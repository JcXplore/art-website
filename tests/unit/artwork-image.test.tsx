import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ArtworkImage } from '@/components/artwork/ArtworkImage'

describe('ArtworkImage', () => {
  it('is not draggable and prevents the context menu', () => {
    render(<ArtworkImage src="/x.jpg" alt="A work" width={800} height={600} sizes="100vw" />)
    const img = screen.getByAltText('A work')
    expect(img).toHaveAttribute('draggable', 'false')
    const notPrevented = fireEvent.contextMenu(img)
    expect(notPrevented).toBe(false)
  })
})
