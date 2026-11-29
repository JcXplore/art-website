import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SoundToggle } from '@/components/layout/SoundToggle'

const play = vi.fn(() => Promise.resolve())
const pause = vi.fn()

beforeEach(() => {
  play.mockClear()
  pause.mockClear()
  localStorage.clear()
  Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: pause })
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
})

describe('SoundToggle', () => {
  it('starts off and says what it will do', () => {
    render(<SoundToggle src="/audio/track.mp3" />)
    const button = screen.getByRole('button', { name: 'Play music' })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(play).not.toHaveBeenCalled()
  })

  it('plays on click and remembers the choice', async () => {
    render(<SoundToggle src="/audio/track.mp3" />)
    await userEvent.click(screen.getByRole('button', { name: 'Play music' }))
    expect(play).toHaveBeenCalledTimes(1)
    const button = screen.getByRole('button', { name: 'Pause music' })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(localStorage.getItem('genesis:sound')).toBe('on')
  })

  it('turns off again and remembers that too', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    render(<SoundToggle src="/audio/track.mp3" />)
    await userEvent.click(screen.getByRole('button', { name: 'Play music' }))
    await userEvent.click(screen.getByRole('button', { name: 'Pause music' }))
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(pause).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Play music' })).toHaveAttribute('aria-pressed', 'false')
    expect(localStorage.getItem('genesis:sound')).toBe('off')
    vi.useRealTimers()
  })

  it('resumes on the first interaction if it was left on (browsers block autoplay)', async () => {
    localStorage.setItem('genesis:sound', 'on')
    render(<SoundToggle src="/audio/track.mp3" />)
    expect(play).not.toHaveBeenCalled()
    await userEvent.click(document.body)
    expect(play).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Pause music' })).toBeInTheDocument()
  })
})
