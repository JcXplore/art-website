import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Hero } from '@/components/home/Hero'

describe('Hero', () => {
  it('has one h1 named "Where art begins", with the italic line outside it', () => {
    render(<Hero />)
    const h1 = screen.getByRole('heading', { level: 1 })
    expect(h1).toHaveAccessibleName('Where art begins')
    const touch = screen.getByText('the space between two hands')
    expect(touch.tagName).toBe('P')
    expect(h1).not.toContainElement(touch)
  })

  it('links to the gallery and to upload, and credits the fresco', () => {
    render(<Hero />)
    expect(screen.getByRole('link', { name: 'Explore the gallery' })).toHaveAttribute('href', '/gallery')
    expect(screen.getByRole('link', { name: 'Upload your art' })).toHaveAttribute('href', '/upload')
    expect(screen.getByText('Michelangelo, The Creation of Adam, c. 1512')).toBeInTheDocument()
  })
})
