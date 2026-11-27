import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

let pathname = '/gallery'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))
vi.mock('@/lib/newsletter/actions', () => ({ joinNewsletter: vi.fn() }))
vi.mock('@/lib/cart/actions', () => ({
  getCartIds: vi.fn(),
  addCartItem: vi.fn(),
  removeCartItem: vi.fn(),
  mergeCart: vi.fn(),
}))

import { Header } from '@/components/layout/Header'
import { CartProvider, useCart } from '@/lib/cart/CartProvider'

const user = { id: 'u1', email: 'a@b.c', handle: 'jane', displayName: 'Jane Doe' }

function renderHeader(ui: React.ReactElement) {
  return render(<CartProvider>{ui}</CartProvider>)
}

function AddTwo() {
  const cart = useCart()
  return (
    <button
      onClick={() => {
        cart.add('a')
        cart.add('b')
      }}
    >
      add two
    </button>
  )
}

describe('Header', () => {
  it('shows Sign in when signed out', () => {
    renderHeader(<Header user={null} />)
    expect(screen.getAllByRole('link', { name: 'Sign in' })[0]).toHaveAttribute('href', '/sign-in')
  })

  it('shows the display name linking to /account when signed in', () => {
    renderHeader(<Header user={user} />)
    expect(screen.getByRole('link', { name: 'Jane Doe' })).toHaveAttribute('href', '/account')
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull()
  })

  it('shows the cart count from the cart', async () => {
    renderHeader(
      <>
        <AddTwo />
        <Header user={null} />
      </>,
    )
    expect(screen.getByRole('link', { name: 'Cart (0)' })).toBeInTheDocument()
    await userEvent.click(screen.getByText('add two'))
    expect(screen.getByRole('link', { name: 'Cart (2)' })).toBeInTheDocument()
  })

  it('uses the overlay variant on the home page and solid elsewhere', () => {
    pathname = '/'
    const { unmount } = renderHeader(<Header user={null} />)
    expect(screen.getByRole('banner')).toHaveAttribute('data-variant', 'overlay')
    unmount()
    pathname = '/gallery'
    renderHeader(<Header user={null} />)
    expect(screen.getByRole('banner')).toHaveAttribute('data-variant', 'solid')
  })

  it('lets an explicit variant prop win', () => {
    renderHeader(<Header user={null} variant="overlay" />)
    expect(screen.getByRole('banner')).toHaveAttribute('data-variant', 'overlay')
  })
})

describe('MobileMenu via Header', () => {
  it('opens on Menu click as a labelled modal dialog and locks scroll', async () => {
    renderHeader(<Header user={user} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /menu/i }))
    const dialog = screen.getByRole('dialog', { name: /menu/i })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(document.body.style.overflow).toBe('hidden')
    expect(within(dialog).getByRole('link', { name: 'Gallery' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('does not offer Sign out when signed out', async () => {
    renderHeader(<Header user={null} />)
    await userEvent.click(screen.getByRole('button', { name: /menu/i }))
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()
  })

  it('traps focus and wraps with Tab and Shift+Tab', async () => {
    renderHeader(<Header user={null} />)
    await userEvent.click(screen.getByRole('button', { name: /menu/i }))
    const dialog = screen.getByRole('dialog')
    const focusables = within(dialog).getAllByRole('link').concat(within(dialog).getAllByRole('button'))
    expect(dialog.contains(document.activeElement)).toBe(true)
    const inDialog = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button'))
    inDialog[inDialog.length - 1].focus()
    await userEvent.tab()
    expect(document.activeElement).toBe(inDialog[0])
    await userEvent.tab({ shift: true })
    expect(document.activeElement).toBe(inDialog[inDialog.length - 1])
    expect(focusables.length).toBeGreaterThan(1)
  })

  it('closes on Escape, returns focus to the trigger and unlocks scroll', async () => {
    renderHeader(<Header user={null} />)
    const trigger = screen.getByRole('button', { name: /menu/i })
    await userEvent.click(trigger)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger).toHaveFocus()
    expect(document.body.style.overflow).toBe('')
  })

  it('closes when a link inside is followed', async () => {
    renderHeader(<Header user={null} />)
    await userEvent.click(screen.getByRole('button', { name: /menu/i }))
    const link = within(screen.getByRole('dialog')).getByRole('link', { name: 'Artists' })
    link.addEventListener('click', (e) => e.preventDefault()) // jsdom cannot navigate
    await act(async () => link.click())
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
