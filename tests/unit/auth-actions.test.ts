import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('server-only', () => ({}))
const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`)
})
vi.mock('next/navigation', () => ({ redirect: (u: string) => redirect(u) }))

const signUpMock = vi.fn()
const signInMock = vi.fn()
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabase: async () => ({
    auth: { signUp: signUpMock, signInWithPassword: signInMock },
  }),
}))
let taken = false
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabase: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: taken ? { id: 'x' } : null, error: null }) }),
      }),
    }),
  }),
}))

import { signUp, signIn } from '@/lib/auth/actions'

function fd(o: Record<string, string>) {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const base = { email: 'jane@example.com', password: 'longenough', handle: 'Jane_Doe', displayName: 'Jane' }

beforeEach(() => {
  vi.clearAllMocks()
  taken = false
  signUpMock.mockResolvedValue({ data: { session: {} }, error: null })
  signInMock.mockResolvedValue({ error: null })
})

describe('signUp', () => {
  it('normalizes an uppercase handle to lowercase', async () => {
    await expect(signUp(fd(base))).rejects.toThrow('REDIRECT:/')
    expect(signUpMock.mock.calls[0][0].options.data.handle).toBe('jane_doe')
  })
  it('trims the handle', async () => {
    await expect(signUp(fd({ ...base, handle: '  Jane_Doe ' }))).rejects.toThrow('REDIRECT:/')
    expect(signUpMock.mock.calls[0][0].options.data.handle).toBe('jane_doe')
  })
  it('returns a friendly error when the handle is taken', async () => {
    taken = true
    expect(await signUp(fd(base))).toEqual({ error: 'That handle is taken' })
    expect(signUpMock).not.toHaveBeenCalled()
  })
  it('maps database errors to a friendly message', async () => {
    signUpMock.mockResolvedValue({ data: {}, error: { message: 'Database error saving new user' } })
    const r = await signUp(fd(base))
    expect(r.error).toBeTruthy()
    expect(r.error).not.toMatch(/database/i)
  })
  it('returns validation errors', async () => {
    expect((await signUp(fd({ ...base, password: 'short' }))).error).toBeTruthy()
  })
  it('redirects to a safe next param only', async () => {
    await expect(signUp(fd({ ...base, next: '/upload' }))).rejects.toThrow('REDIRECT:/upload')
    await expect(signUp(fd({ ...base, next: '//evil.com' }))).rejects.toThrow('REDIRECT:/')
  })
})

describe('signIn', () => {
  it('returns an error on bad credentials', async () => {
    signInMock.mockResolvedValue({ error: { message: 'Invalid login credentials' } })
    expect((await signIn(fd({ email: 'a@b.co', password: 'x' }))).error).toBeTruthy()
  })
  it('redirects to next on success', async () => {
    await expect(signIn(fd({ email: 'a@b.co', password: 'x', next: '/account/likes' }))).rejects.toThrow(
      'REDIRECT:/account/likes',
    )
  })
})
