import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Faq } from '@/components/home/Faq'

describe('Faq', () => {
  it('shows visitor questions first and artist questions after switching tabs', async () => {
    render(<Faq />)
    const visitors = screen.getByRole('tab', { name: 'Visitors' })
    const artists = screen.getByRole('tab', { name: 'Artists' })
    expect(visitors).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('button', { name: 'When can I buy art?' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Who owns the art I upload?' })).toBeNull()

    await userEvent.click(artists)
    expect(artists).toHaveAttribute('aria-selected', 'true')
    expect(visitors).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByRole('button', { name: 'Who owns the art I upload?' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'How do I protect my images?' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'When can I buy art?' })).toBeNull()
    expect(screen.getAllByRole('button', { expanded: false })).toHaveLength(4)
  })

  it('moves between tabs with the arrow keys', async () => {
    render(<Faq />)
    screen.getByRole('tab', { name: 'Visitors' }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: 'Artists' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: 'Artists' })).toHaveAttribute('aria-selected', 'true')
  })

  it('toggles an answer with aria-expanded', async () => {
    render(<Faq />)
    const q = screen.getByRole('button', { name: 'Is it free to join?' })
    const answer = document.getElementById(q.getAttribute('aria-controls')!)!
    expect(q).toHaveAttribute('aria-expanded', 'false')
    expect(answer).not.toBeVisible()

    await userEvent.click(q)
    expect(q).toHaveAttribute('aria-expanded', 'true')
    expect(answer).toBeVisible()

    await userEvent.click(q)
    expect(q).toHaveAttribute('aria-expanded', 'false')
    expect(answer).not.toBeVisible()
  })
})
