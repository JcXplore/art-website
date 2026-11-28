/**
 * Small physics helpers for the drifting, draggable featured row.
 * Units: px and seconds (velocities in px/s), except pointer timestamps in ms.
 */

/** Keep an offset within one period (-period, 0], so a doubled row loops seamlessly. */
export function wrap(x: number, period: number): number {
  if (period <= 0) return 0
  const r = x % period
  const w = r > 0 ? r - period : r
  return w === -0 || Math.abs(w) === period ? 0 : w
}

/**
 * Ease the velocity toward `target` (critically damped, no overshoot).
 * `tau` is the time constant in seconds: after a throw the row glides on
 * its momentum, then settles back into its slow drift.
 */
export function relax(velocity: number, target: number, dt: number, tau = 0.7): number {
  if (velocity === target) return target
  return target + (velocity - target) * Math.exp(-dt / tau)
}

/** Pointer velocity (px/s) over the last `windowMs` before `now`; 0 if the pointer paused. */
export function releaseVelocity(samples: { x: number; t: number }[], now: number, windowMs = 100): number {
  const recent = samples.filter((s) => now - s.t <= windowMs)
  if (recent.length < 2) return 0
  const first = recent[0]
  const last = recent[recent.length - 1]
  const dt = last.t - first.t
  return dt > 0 ? ((last.x - first.x) / dt) * 1000 : 0
}
