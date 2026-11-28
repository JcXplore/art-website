import { describe, it, expect } from 'vitest'
import { wrap, relax, releaseVelocity } from '@/lib/motion/marquee'

describe('marquee physics', () => {
  it('wraps the offset into one period so the doubled row loops seamlessly', () => {
    expect(wrap(0, 1000)).toBe(0)
    expect(wrap(-250, 1000)).toBe(-250)
    expect(wrap(-1000, 1000)).toBe(0)
    expect(wrap(-1250, 1000)).toBe(-250)
    expect(wrap(150, 1000)).toBe(-850)
    expect(wrap(123, 0)).toBe(0)
  })

  it('relaxes velocity toward the cruise speed without overshooting', () => {
    let v = -800
    for (let i = 0; i < 360; i++) v = relax(v, -40, 1 / 60) // 6 s
    expect(v).toBeCloseTo(-40, 0)
    expect(relax(-800, -40, 1 / 60)).toBeGreaterThan(-800)
    expect(relax(-800, -40, 1 / 60)).toBeLessThan(-40)
    expect(relax(-40, -40, 1 / 60)).toBe(-40)
  })

  it('measures release velocity from recent pointer samples only', () => {
    const samples = [
      { x: 0, t: 0 },
      { x: 10, t: 100 },
      { x: 30, t: 200 },
      { x: 60, t: 250 },
    ]
    // Only the last ~100 ms count: from (10,100)... newest window is t >= 150 → (30,200)→(60,250) = 600 px/s
    expect(releaseVelocity(samples, 250)).toBeCloseTo(600, 0)
    expect(releaseVelocity([{ x: 5, t: 0 }], 0)).toBe(0)
    // A pause before letting go means no throw.
    expect(releaseVelocity(samples, 600)).toBe(0)
  })
})
