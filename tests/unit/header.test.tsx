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

describe('Menu via Header', () => {
  const menuButton = () => screen.getByRole('button', { name: /menu/i })
  const panel = () => screen.queryByRole('navigation', { name: 'Menu' })

  it('opens a menu panel from the Menu button, which turns into Close in the same place', async () => {
    renderHeader(<Header user={user} />)
    expect(panel()).toBeNull()
    const trigger = menuButton()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAccessibleName('Close menu')
    expect(trigger).toHaveAttribute('aria-controls', panel()!.id)
    expect(document.body.style.overflow).toBe('hidden')
    for (const name of ['Home', 'Gallery', 'Artists', 'Upload']) {
      expect(within(panel()!).getByRole('link', { name })).toBeInTheDocument()
    }
    expect(within(panel()!).getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('marks the page you are on', async () => {
    pathname = '/gallery'
    renderHeader(<Header user={null} />)
    await userEvent.click(menuButton())
    expect(within(panel()!).getByRole('link', { name: 'Gallery' })).toHaveAttribute('aria-current', 'page')
    expect(within(panel()!).getByRole('link', { name: 'Artists' })).not.toHaveAttribute('aria-current')
  })

  it('offers Sign in and Create account when signed out', async () => {
    renderHeader(<Header user={null} />)
    await userEvent.click(menuButton())
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()
    expect(within(panel()!).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in')
    expect(within(panel()!).getByRole('link', { name: 'Create account' })).toHaveAttribute('href', '/sign-up')
  })

  it('closes from the same button, keeping focus there and unlocking scroll', async () => {
    renderHeader(<Header user={null} />)
    const trigger = menuButton()
    await userEvent.click(trigger)
    await userEvent.click(trigger)
    expect(panel()).toBeNull()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveAccessibleName('Menu')
    expect(trigger).toHaveFocus()
    expect(document.body.style.overflow).toBe('')
  })

  it('closes on Escape and returns focus to the button', async () => {
    renderHeader(<Header user={null} />)
    const trigger = menuButton()
    await userEvent.click(trigger)
    expect(panel()!.contains(document.activeElement)).toBe(true)
    await userEvent.keyboard('{Escape}')
    expect(panel()).toBeNull()
    expect(trigger).toHaveFocus()
  })

  it('fills the screen with contact details and links along the bottom', async () => {
    renderHeader(<Header user={null} />)
    await userEvent.click(menuButton())
    expect(within(panel()!).getByRole('link', { name: 'hello@example.com' })).toHaveAttribute('href', 'mailto:hello@example.com')
    expect(within(panel()!).getByRole('link', { name: 'Instagram' })).toBeInTheDocument()
    expect(within(panel()!).getByRole('link', { name: 'WhatsApp' })).toBeInTheDocument()
  })

  it('keeps Tab moving between the menu and its Close button', async () => {
    renderHeader(<Header user={null} />)
    const trigger = menuButton()
    await userEvent.click(trigger)
    const items = Array.from(panel()!.querySelectorAll<HTMLElement>('a[href], button'))
    expect(document.activeElement).toBe(items[0])
    items[items.length - 1].focus()
    await userEvent.tab()
    expect(trigger).toHaveFocus()
    await userEvent.tab({ shift: true })
    expect(document.activeElement).toBe(items[items.length - 1])
  })

  it('closes when a link inside is followed', async () => {
    renderHeader(<Header user={null} />)
    await userEvent.click(menuButton())
    const link = within(panel()!).getByRole('link', { name: 'Artists' })
    link.addEventListener('click', (e) => e.preventDefault()) // jsdom cannot navigate
    await act(async () => link.click())
    expect(panel()).toBeNull()
  })
})
