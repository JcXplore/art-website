import { describe, it, expect } from 'vitest'
import { safeNext, signUpSchema } from '@/lib/auth/schema'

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

describe('safeNext', () => {
  it.each([
    '/\t/evil.com',
    '/\n/evil.com',
    '/\r/evil.com',
    '/\x00/evil.com',
    '/\x7f/evil.com',
    '/\\evil.com',
    '/a\\b',
    '//evil.com',
    'https://evil.com',
    'evil.com',
    '',
  ])('rejects %j', (next) => {
    expect(safeNext(next)).toBe('/')
  })

  it('keeps a percent-encoded tab literal: it stays a same-origin path', () => {
    expect(safeNext('/%09/evil.com')).toBe('/%09/evil.com')
    expect(new URL(safeNext('/%09/evil.com'), 'https://site.test').origin).toBe('https://site.test')
  })

  it.each(['/', '/gallery?x=1', '/account/artworks', '/artwork/abc#top'])('accepts %j', (next) => {
    expect(safeNext(next)).toBe(next)
  })

  it.each([undefined, null, 42, ['/gallery'], { next: '/' }])('returns / for non-string %j', (next) => {
    expect(safeNext(next)).toBe('/')
  })
})
