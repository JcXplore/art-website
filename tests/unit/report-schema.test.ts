import { describe, it, expect } from 'vitest'
import { reportSchema } from '@/lib/reports/schema'

const id = '8f14e45f-ceea-467f-a0e6-2e6a3b1c9d10'

describe('reportSchema', () => {
  it('accepts every known reason, with or without a note', () => {
    for (const reason of ['copyright', 'offensive', 'spam', 'other']) {
      expect(reportSchema.safeParse({ artworkId: id, reason }).success).toBe(true)
    }
    expect(reportSchema.safeParse({ artworkId: id, reason: 'spam', note: 'looks off' }).success).toBe(true)
  })
  it('rejects an unknown reason', () => {
    expect(reportSchema.safeParse({ artworkId: id, reason: 'boring' }).success).toBe(false)
  })
  it('rejects a non-UUID artwork id', () => {
    expect(reportSchema.safeParse({ artworkId: 'nope', reason: 'spam' }).success).toBe(false)
  })
  it('rejects a 1001-character note and accepts 1000', () => {
    expect(reportSchema.safeParse({ artworkId: id, reason: 'other', note: 'x'.repeat(1001) }).success).toBe(false)
    expect(reportSchema.safeParse({ artworkId: id, reason: 'other', note: 'x'.repeat(1000) }).success).toBe(true)
  })
  it('trims the note', () => {
    const r = reportSchema.parse({ artworkId: id, reason: 'other', note: '  hi  ' })
    expect(r.note).toBe('hi')
  })
})
