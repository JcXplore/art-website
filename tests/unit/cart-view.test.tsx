import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ArtworkCard } from '@/lib/supabase/types'

const { getCartCards, joinCheckoutWaitlist } = vi.hoisted(() => ({ getCartCards: vi.fn(), joinCheckoutWaitlist: vi.fn() }))
vi.mock('@/lib/cart/actions', () => ({ getCartCards, joinCheckoutWaitlist }))

const cart = vi.hoisted(() => ({ ids: ['a', 'gone'], remove: vi.fn(), add: vi.fn(), has: vi.fn(), count: 2, clear: vi.fn(), ready: true }))
vi.mock('@/lib/cart/CartProvider', () => ({ useCart: () => cart }))

import { CartView } from '@/app/cart/CartView'

const card = (id: string, title: string, price: number): ArtworkCard => ({
  id,
  title,
  artistId: 'x',
  artistName: 'Ada Artist',
  artistHandle: 'ada',
  previewUrl: 'http://localhost/p.jpg',
  thumbUrl: 'http://localhost/t.jpg',
  width: 4,
  height: 3,
  price,
  currency: 'USD',
  status: 'for_sale',
  medium: 'photography',
  styles: [],
  likeCount: 0,
  createdAt: '2026-01-01T00:00:00Z',
})

beforeEach(() => {
  vi.clearAllMocks()
  cart.ids = ['a', 'gone']
  cart.ready = true
})

describe('CartView', () => {
  it('shows only found items, totals them, and drops missing ids from the cart', async () => {
    getCartCards.mockResolvedValue([card('a', 'Blue Study', 45)])
    render(<CartView />)
    expect(await screen.findByText('Blue Study')).toBeInTheDocument()
    expect(screen.getByText('Ada Artist')).toBeInTheDocument()
    expect(screen.getByTestId('cart-total')).toHaveTextContent('$45')
    await waitFor(() => expect(cart.remove).toHaveBeenCalledWith('gone'))
    expect(cart.remove).not.toHaveBeenCalledWith('a')
  })

  it('removes an item with its Remove button', async () => {
    getCartCards.mockResolvedValue([card('a', 'Blue Study', 45)])
    render(<CartView />)
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Blue Study' }))
    expect(cart.remove).toHaveBeenCalledWith('a')
  })

  it('shows the empty state with a Gallery link', () => {
    cart.ids = []
    render(<CartView />)
    expect(screen.getByText('Your cart is empty')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Gallery' })).toHaveAttribute('href', '/gallery')
    expect(getCartCards).not.toHaveBeenCalled()
  })

  it('checkout button is focusable, aria-disabled, and reveals the waitlist form', async () => {
    getCartCards.mockResolvedValue([card('a', 'Blue Study', 45)])
    joinCheckoutWaitlist.mockResolvedValue({ ok: true })
    render(<CartView />)
    const btn = await screen.findByRole('button', { name: 'Checkout coming soon' })
    expect(btn).toHaveAttribute('aria-disabled', 'true')
    expect(btn).not.toBeDisabled()
    expect(screen.queryByLabelText('Tell me when buying opens')).toBeNull()
    await userEvent.click(btn)
    await userEvent.type(screen.getByLabelText('Tell me when buying opens'), 'me@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Notify me' }))
    expect(joinCheckoutWaitlist).toHaveBeenCalledWith('me@example.com')
    expect(await screen.findByText(/we.ll let you know/i)).toBeInTheDocument()
  })

  it('shows an error for an invalid email', async () => {
    getCartCards.mockResolvedValue([card('a', 'Blue Study', 45)])
    joinCheckoutWaitlist.mockResolvedValue({ ok: false, error: 'invalid_email' })
    render(<CartView />)
    await userEvent.click(await screen.findByRole('button', { name: 'Checkout coming soon' }))
    await userEvent.type(screen.getByLabelText('Tell me when buying opens'), 'bad')
    await userEvent.click(screen.getByRole('button', { name: 'Notify me' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Please enter a valid email')
  })
})
