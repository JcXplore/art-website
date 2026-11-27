import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('server-only', () => ({}))
const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT:${url}`)
})
vi.mock('next/navigation', () => ({ redirect: (u: string) => redirect(u) }))

const signUpMock = vi.fn()
const signInMock = vi.fn()
const resetMock = vi.fn()
const updateUserMock = vi.fn()
const getUserMock = vi.fn()
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabase: async () => ({
    auth: {
      signUp: signUpMock,
      signInWithPassword: signInMock,
      resetPasswordForEmail: resetMock,
      updateUser: updateUserMock,
      getUser: getUserMock,
    },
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

import { signUp, signIn, requestPasswordReset, updatePassword } from '@/lib/auth/actions'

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
  resetMock.mockResolvedValue({ data: {}, error: null })
  updateUserMock.mockResolvedValue({ data: {}, error: null })
  getUserMock.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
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

describe('requestPasswordReset', () => {
  const neutral = { notice: 'If that email has an account, we’ve sent a reset link.' }

  it('sends a reset link that comes back through the callback to /reset-password', async () => {
    expect(await requestPasswordReset(fd({ email: ' jane@example.com ' }))).toEqual(neutral)
    expect(resetMock).toHaveBeenCalledWith('jane@example.com', {
      redirectTo: 'http://localhost:3000/auth/callback?next=%2Freset-password',
    })
  })

  it('answers the same whether or not the email has an account (no enumeration)', async () => {
    resetMock.mockResolvedValue({ data: null, error: { message: 'User not found', status: 400 } })
    expect(await requestPasswordReset(fd({ email: 'nobody@example.com' }))).toEqual(neutral)
    resetMock.mockRejectedValue(new Error('network'))
    expect(await requestPasswordReset(fd({ email: 'nobody@example.com' }))).toEqual(neutral)
  })

  it('rejects a malformed email without calling Supabase', async () => {
    expect(await requestPasswordReset(fd({ email: 'nope' }))).toEqual({ error: 'That email doesn’t look right — check for a typo.' })
    expect(resetMock).not.toHaveBeenCalled()
  })
})

describe('updatePassword', () => {
  it('updates the password and goes to the account page', async () => {
    await expect(updatePassword(fd({ password: 'new-password-1', confirm: 'new-password-1' }))).rejects.toThrow(
      'REDIRECT:/account',
    )
    expect(updateUserMock).toHaveBeenCalledWith({ password: 'new-password-1' })
  })

  it('needs a signed-in session (from the reset link)', async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null })
    await expect(updatePassword(fd({ password: 'new-password-1', confirm: 'new-password-1' }))).rejects.toThrow(
      'REDIRECT:/sign-in?next=%2Freset-password',
    )
    expect(updateUserMock).not.toHaveBeenCalled()
  })

  it('validates length and confirmation', async () => {
    expect(await updatePassword(fd({ password: 'short', confirm: 'short' }))).toEqual({
      error: 'Use at least 8 characters.',
    })
    expect(await updatePassword(fd({ password: 'new-password-1', confirm: 'other-password' }))).toEqual({
      error: 'The passwords don’t match.',
    })
    expect(updateUserMock).not.toHaveBeenCalled()
  })

  it('reports a refused update in plain language', async () => {
    updateUserMock.mockResolvedValue({ data: null, error: { message: 'New password should be different', code: 'same_password' } })
    expect(await updatePassword(fd({ password: 'new-password-1', confirm: 'new-password-1' }))).toEqual({
      error: 'Choose a password you haven’t used for this account before.',
    })
  })
})
