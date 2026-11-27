import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ShareButton } from '@/components/artwork/ShareButton'

function setup({ coarse, share }: { coarse: boolean; share: boolean }) {
  const shareFn = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'share', { value: share ? shareFn : undefined, configurable: true })
  vi.stubGlobal(
    'matchMedia',
    vi.fn((q: string) => ({ matches: q === '(pointer: coarse)' ? coarse : false, media: q, addEventListener() {}, removeEventListener() {} })),
  )
  render(<ShareButton artworkId="a1" title="Dusk" imageUrl="https://img.test/a1.jpg" />)
  return shareFn
}

afterEach(() => {
  vi.unstubAllGlobals()
  Object.defineProperty(navigator, 'share', { value: undefined, configurable: true })
})

describe('ShareButton', () => {
  it('uses the native share sheet on touch devices', async () => {
    const share = setup({ coarse: true, share: true })
    await userEvent.click(screen.getByRole('button', { name: 'Share Dusk' }))
    expect(share).toHaveBeenCalledWith({ title: 'Dusk', url: expect.stringMatching(/\/artwork\/a1$/) })
    expect(screen.queryByRole('group', { name: 'Share Dusk' })).not.toBeInTheDocument()
  })

  it('shows the share menu with a mouse, even when navigator.share exists (desktop browsers)', async () => {
    const share = setup({ coarse: false, share: true })
    await userEvent.click(screen.getByRole('button', { name: 'Share Dusk' }))
    expect(share).not.toHaveBeenCalled()
    expect(screen.getByRole('group', { name: 'Share Dusk' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument()
  })

  it('shows the menu on touch devices without navigator.share', async () => {
    setup({ coarse: true, share: false })
    await userEvent.click(screen.getByRole('button', { name: 'Share Dusk' }))
    expect(screen.getByRole('group', { name: 'Share Dusk' })).toBeInTheDocument()
  })
})
