import { describe, it, expect } from 'vitest'
import { fieldErrors } from '@/lib/forms/fieldErrors'
import { signInSchema, signUpSchema, resetPasswordSchema, normalizeSignUp } from '@/lib/auth/schema'

describe('fieldErrors', () => {
  it('returns no errors for valid input', () => {
    expect(fieldErrors(signInSchema, { email: 'a@b.co', password: 'x' })).toEqual({})
  })

  it('returns one plain-language message per field, the first issue wins', () => {
    expect(fieldErrors(signInSchema, { email: '', password: '' })).toEqual({
      email: 'Enter your email address.',
      password: 'Enter your password.',
    })
  })

  it('names the problem and the fix for a malformed email', () => {
    expect(fieldErrors(signInSchema, { email: 'jane@', password: 'x' })).toEqual({
      email: 'That email doesn’t look right — check for a typo.',
    })
  })

  it('validates sign-up fields after normalising the handle', () => {
    const values = normalizeSignUp({ displayName: '', handle: '  Jane_Doe ', email: 'jane@example.com', password: 'short' })
    expect(values.handle).toBe('jane_doe')
    expect(fieldErrors(signUpSchema, values)).toEqual({
      displayName: 'Enter the name to show on your work.',
      password: 'Use at least 8 characters.',
    })
  })

  it('explains the handle rules', () => {
    const values = normalizeSignUp({ displayName: 'Jane', handle: 'j!', email: 'jane@example.com', password: 'longenough' })
    expect(fieldErrors(signUpSchema, values)).toEqual({
      handle: 'Use 3–30 lowercase letters, numbers or underscores.',
    })
  })

  it('reports a mismatched confirmation on the confirm field', () => {
    expect(fieldErrors(resetPasswordSchema, { password: 'longenough', confirm: 'different1' })).toEqual({
      confirm: 'The passwords don’t match.',
    })
  })
})
