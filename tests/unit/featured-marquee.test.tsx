import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FeaturedMarquee, type MarqueeItem } from '@/components/home/FeaturedMarquee'

const items: MarqueeItem[] = Array.from({ length: 3 }, (_, i) => ({
  id: `a${i}`,
  title: `Work ${i}`,
  artistName: `Artist ${i}`,
  previewUrl: `http://127.0.0.1:54321/storage/v1/object/public/previews/x/a${i}-preview.jpg`,
  width: 1600,
  height: 1200,
}))

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((q: string) => ({
      matches: reduce && q.includes('reduce'),
      media: q,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  )
}

describe('FeaturedMarquee', () => {
  beforeEach(() => mockReducedMotion(false))

  it('lists each work once for assistive tech, linking to its page', () => {
    render(<FeaturedMarquee items={items} />)
    const list = screen.getByRole('list', { name: 'Featured works' })
    const links = within(list).getAllByRole('link')
    expect(links).toHaveLength(3)
    expect(links[0]).toHaveAttribute('href', '/artwork/a0')
    expect(links[0]).toHaveAccessibleName(/Work 0.*Artist 0/)
  })

  it('keeps the looping copies out of the tab order and the accessibility tree', () => {
    const { container } = render(<FeaturedMarquee items={items} />)
    const copies = container.querySelectorAll('ul[aria-hidden="true"]')
    expect(copies.length).toBeGreaterThan(0)
    for (const copy of copies) {
      expect(copy).toHaveAttribute('inert')
    }
    expect(screen.getAllByRole('link', { name: /Work 0/ })).toHaveLength(1)
  })

  it('has a Pause / Play control for the moving row', async () => {
    render(<FeaturedMarquee items={items} />)
    const button = screen.getByRole('button', { name: 'Pause the moving gallery' })
    await userEvent.click(button)
    expect(screen.getByRole('button', { name: 'Play the moving gallery' })).toBeInTheDocument()
  })

  it('does not move on its own, or offer Pause, when reduced motion is preferred', () => {
    mockReducedMotion(true)
    render(<FeaturedMarquee items={items} />)
    expect(screen.queryByRole('button', { name: /moving gallery/ })).toBeNull()
  })

  it('links to the full gallery', () => {
    render(<FeaturedMarquee items={items} />)
    expect(screen.getByRole('link', { name: 'View gallery' })).toHaveAttribute('href', '/gallery')
  })
})
