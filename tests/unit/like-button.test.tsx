import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const toggleLike = vi.fn()
vi.mock('@/lib/likes/actions', () => ({ toggleLike: (...a: unknown[]) => toggleLike(...a) }))
vi.mock('next/navigation', () => ({ usePathname: () => '/gallery' }))

import { LikeButton } from '@/components/artwork/LikeButton'

beforeEach(() => toggleLike.mockReset())

describe('LikeButton', () => {
  it('toggles optimistically and settles on the server count', async () => {
    toggleLike.mockResolvedValue({ ok: true, liked: true, count: 4 })
    render(<LikeButton artworkId="a1" title="Dusk" initialLiked={false} initialCount={3} />)
    const btn = screen.getByRole('button', { name: /^Like Dusk/ })
    expect(btn).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(btn)
    expect(btn).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(screen.getByText('4')).toBeInTheDocument())
    expect(toggleLike).toHaveBeenCalledWith('a1')
  })

  it('reverts and shows a sign-in prompt on auth error', async () => {
    toggleLike.mockResolvedValue({ ok: false, error: 'auth' })
    render(<LikeButton artworkId="a1" title="Dusk" initialLiked={false} initialCount={3} />)
    const btn = screen.getByRole('button', { name: /^Like Dusk/ })
    await userEvent.click(btn)
    expect(await screen.findByText('Sign in to like this piece')).toBeInTheDocument()
    expect(btn).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in?next=%2Fgallery')
  })

  it('closes the prompt on Escape', async () => {
    toggleLike.mockResolvedValue({ ok: false, error: 'auth' })
    render(<LikeButton artworkId="a1" title="Dusk" initialLiked={false} initialCount={0} />)
    await userEvent.click(screen.getByRole('button', { name: /^Like Dusk/ }))
    await screen.findByText('Sign in to like this piece')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByText('Sign in to like this piece')).not.toBeInTheDocument()
  })
})
