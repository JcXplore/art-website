import { describe, it, expect, vi, beforeEach } from 'vitest'

const upsert = vi.fn()
const from = vi.fn(() => ({ upsert }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminSupabase: () => ({ from }) }))
vi.mock('@/lib/supabase/server', () => ({ createServerSupabase: vi.fn(), getCurrentUser: vi.fn() }))

import { joinCheckoutWaitlist } from '@/lib/cart/actions'

beforeEach(() => {
  upsert.mockReset()
  from.mockClear()
  upsert.mockResolvedValue({ error: null })
})

describe('joinCheckoutWaitlist', () => {
  it('rejects invalid emails without touching the database', async () => {
    expect(await joinCheckoutWaitlist('nope')).toEqual({ ok: false, error: 'invalid_email' })
    expect(upsert).not.toHaveBeenCalled()
  })
  it('upserts a trimmed email into checkout_waitlist ignoring duplicates', async () => {
    expect(await joinCheckoutWaitlist(' a@b.co ')).toEqual({ ok: true })
    expect(from).toHaveBeenCalledWith('checkout_waitlist')
    expect(upsert).toHaveBeenCalledWith({ email: 'a@b.co' }, { onConflict: 'email', ignoreDuplicates: true })
  })
  it('returns ok on a duplicate-key error', async () => {
    upsert.mockResolvedValue({ error: { code: '23505' } })
    expect(await joinCheckoutWaitlist('a@b.co')).toEqual({ ok: true })
  })
})
