import { describe, it, expect, vi, beforeEach } from 'vitest'

const upsert = vi.fn()
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabase: () => ({ from: () => ({ upsert }) }),
}))

import { joinNewsletter } from '@/lib/newsletter/actions'

beforeEach(() => {
  upsert.mockReset()
  upsert.mockResolvedValue({ error: null })
})

describe('joinNewsletter', () => {
  it('rejects invalid emails without touching the database', async () => {
    expect(await joinNewsletter('nope')).toEqual({ ok: false, error: 'invalid_email' })
    expect(upsert).not.toHaveBeenCalled()
  })

  it('upserts a trimmed email ignoring duplicates', async () => {
    expect(await joinNewsletter('  a@b.co ')).toEqual({ ok: true })
    expect(upsert).toHaveBeenCalledWith({ email: 'a@b.co' }, { onConflict: 'email', ignoreDuplicates: true })
  })

  it('returns ok on a duplicate-key error so membership is not revealed', async () => {
    upsert.mockResolvedValue({ error: { code: '23505' } })
    expect(await joinNewsletter('a@b.co')).toEqual({ ok: true })
  })
})
