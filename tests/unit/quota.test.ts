import { describe, it, expect } from 'vitest'
import { quotaCheck } from '@/lib/upload/quota'

const MB = 1024 * 1024

describe('quotaCheck', () => {
  it('rejects 140 MB used + 8 MB incoming (estimate of 10 MB leaves no headroom)', () => {
    expect(quotaCheck(140 * MB, 8 * MB).ok).toBe(false)
  })
  it('accepts 100 MB used + 8 MB incoming and reports remaining', () => {
    expect(quotaCheck(100 * MB, 8 * MB)).toEqual({ ok: true, remaining: 150 * MB - 100 * MB })
  })
  it('accepts an estimate just under the remaining space', () => {
    expect(quotaCheck(140 * MB, 8 * MB - 1).ok).toBe(true)
  })
  it('never reports negative remaining', () => {
    expect(quotaCheck(200 * MB, 1)).toEqual({ ok: false, remaining: 0 })
  })
})
