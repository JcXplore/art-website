import { describe, it, expect, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createServerSupabase: vi.fn() }))
const { ilikeOrPattern } = await import('@/lib/data/artworks')

describe('ilikeOrPattern', () => {
  it('quotes the pattern and escapes LIKE wildcards', () => {
    expect(ilikeOrPattern('plain')).toBe('"%plain%"')
    expect(ilikeOrPattern('50%_x')).toBe('"%50\\\\%\\\\_x%"')
  })
  it('keeps commas, parentheses and dots inside the quotes', () => {
    expect(ilikeOrPattern('a,b(c)%')).toBe('"%a,b(c)\\\\%%"')
  })
  it('escapes quotes and backslashes for the PostgREST quoted-value syntax', () => {
    expect(ilikeOrPattern('x"y')).toBe('"%x\\"y%"')
    expect(ilikeOrPattern('x\\y')).toBe('"%x\\\\\\\\y%"')
  })
  it('replaces * (PostgREST wildcard alias) with a one-char wildcard', () => {
    expect(ilikeOrPattern('a*b')).toBe('"%a_b%"')
  })
})
