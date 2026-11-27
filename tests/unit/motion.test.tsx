import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

const lenis = vi.hoisted(() => {
  const instance = { on: vi.fn(), raf: vi.fn(), destroy: vi.fn() }
  return { instance, ctor: vi.fn(function () { return instance }) }
})
vi.mock('lenis', () => ({ default: lenis.ctor }))

const gsapMock = vi.hoisted(() => {
  const ctx = { revert: vi.fn() }
  return {
    ctx,
    gsap: {
      registerPlugin: vi.fn(),
      context: vi.fn((fn: () => void) => {
        fn()
        return ctx
      }),
      from: vi.fn(),
      fromTo: vi.fn(),
      to: vi.fn(),
      utils: { toArray: (sel: string) => Array.from(document.querySelectorAll(sel)) },
      ticker: { add: vi.fn(), remove: vi.fn(), lagSmoothing: vi.fn() },
    },
  }
})
vi.mock('gsap', () => ({ default: gsapMock.gsap, gsap: gsapMock.gsap }))
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: { update: vi.fn() } }))

import { MotionProvider } from '@/components/motion/MotionProvider'
import { Reveal } from '@/components/motion/Reveal'

function mockReducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion: reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

describe('MotionProvider', () => {
  beforeEach(() => vi.clearAllMocks())

  it('does not start Lenis or any animation when reduced motion is preferred', () => {
    mockReducedMotion(true)
    render(
      <MotionProvider>
        <Reveal>
          <p>Hello</p>
        </Reveal>
      </MotionProvider>,
    )
    expect(screen.getByText('Hello')).toBeVisible()
    expect(lenis.ctor).not.toHaveBeenCalled()
    expect(gsapMock.gsap.registerPlugin).not.toHaveBeenCalled()
    expect(gsapMock.gsap.from).not.toHaveBeenCalled()
    expect(gsapMock.gsap.fromTo).not.toHaveBeenCalled()
  })

  it('starts Lenis and reveals, and cleans both up on unmount', () => {
    mockReducedMotion(false)
    const { unmount } = render(
      <MotionProvider>
        <Reveal>
          <p>Hello</p>
        </Reveal>
      </MotionProvider>,
    )
    expect(lenis.ctor).toHaveBeenCalledTimes(1)
    expect(gsapMock.gsap.registerPlugin).toHaveBeenCalled()
    const revealed = gsapMock.gsap.from.mock.calls.find(([el]) => (el as HTMLElement).textContent === 'Hello')
    expect(revealed?.[1]).toMatchObject({ y: 24, opacity: 0, duration: 1.1 })

    unmount()
    expect(lenis.instance.destroy).toHaveBeenCalled()
    expect(gsapMock.ctx.revert).toHaveBeenCalled()
    expect(gsapMock.gsap.ticker.remove).toHaveBeenCalled()
  })
})
