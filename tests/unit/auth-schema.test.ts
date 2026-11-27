import { describe, it, expect } from 'vitest'
import { signUpSchema } from '@/lib/auth/schema'

const valid = { email: 'jane@example.com', password: 'longenough', handle: 'jane_doe', displayName: 'Jane Doe' }

describe('signUpSchema', () => {
  it('accepts a valid sign-up', () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true)
  })
  it.each(['Ab', 'has space', 'x'.repeat(31), 'UPPER'])('rejects handle %j', (handle) => {
    expect(signUpSchema.safeParse({ ...valid, handle }).success).toBe(false)
  })
  it('rejects a 7-character password and accepts 8', () => {
    expect(signUpSchema.safeParse({ ...valid, password: '1234567' }).success).toBe(false)
    expect(signUpSchema.safeParse({ ...valid, password: '12345678' }).success).toBe(true)
  })
  it('rejects bad email and display names outside 1-60', () => {
    expect(signUpSchema.safeParse({ ...valid, email: 'nope' }).success).toBe(false)
    expect(signUpSchema.safeParse({ ...valid, displayName: '' }).success).toBe(false)
    expect(signUpSchema.safeParse({ ...valid, displayName: 'x'.repeat(61) }).success).toBe(false)
  })
})
