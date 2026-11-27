import { describe, it, expect } from 'vitest'
import { validateFileMeta, artworkFieldsSchema } from '@/lib/upload/validate'

const MB = 1024 * 1024

describe('validateFileMeta', () => {
  it('rejects webp as unsupported_type', () => {
    expect(validateFileMeta({ type: 'image/webp', size: 1000 })).toEqual({ ok: false, error: 'unsupported_type' })
  })
  it('rejects one byte over 10 MB as too_large', () => {
    expect(validateFileMeta({ type: 'image/jpeg', size: 10 * MB + 1 })).toEqual({ ok: false, error: 'too_large' })
  })
  it('accepts exactly 10 MB jpeg', () => {
    expect(validateFileMeta({ type: 'image/jpeg', size: 10 * MB })).toEqual({ ok: true })
  })
  it('accepts png', () => {
    expect(validateFileMeta({ type: 'image/png', size: 1 })).toEqual({ ok: true })
  })
  it('rejects empty files', () => {
    expect(validateFileMeta({ type: 'image/png', size: 0 })).toEqual({ ok: false, error: 'unsupported_type' })
  })
})

const base = {
  title: 'Evening field',
  description: 'Oil-ish',
  medium: 'digital_painting',
  styles: ['abstract', 'landscape'],
  status: 'for_sale',
  price: 120,
  watermark: 'corner',
}

describe('artworkFieldsSchema', () => {
  it('accepts a valid for_sale artwork', () => {
    const r = artworkFieldsSchema.safeParse(base)
    expect(r.success).toBe(true)
    expect(r.data?.price).toBe(120)
  })
  it('rejects for_sale without price', () => {
    const r = artworkFieldsSchema.safeParse({ ...base, price: undefined })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].path).toEqual(['price'])
  })
  it('strips price to null when not_for_sale', () => {
    const r = artworkFieldsSchema.safeParse({ ...base, status: 'not_for_sale', price: 50 })
    expect(r.success).toBe(true)
    expect(r.data?.price).toBeNull()
  })
  it('strips price to null when price_on_request', () => {
    const r = artworkFieldsSchema.safeParse({ ...base, status: 'price_on_request', price: 50 })
    expect(r.data?.price).toBeNull()
  })
  it('rejects 4 styles', () => {
    expect(
      artworkFieldsSchema.safeParse({ ...base, styles: ['abstract', 'pop', 'dark', 'minimal'] }).success,
    ).toBe(false)
  })
  it('rejects duplicate styles', () => {
    expect(artworkFieldsSchema.safeParse({ ...base, styles: ['pop', 'pop'] }).success).toBe(false)
  })
  it('rejects unknown styles and mediums', () => {
    expect(artworkFieldsSchema.safeParse({ ...base, styles: ['baroque'] }).success).toBe(false)
    expect(artworkFieldsSchema.safeParse({ ...base, medium: 'oil' }).success).toBe(false)
  })
  it('rejects a title of spaces', () => {
    expect(artworkFieldsSchema.safeParse({ ...base, title: '    ' }).success).toBe(false)
  })
  it('trims the title and rejects one over 120 chars', () => {
    expect(artworkFieldsSchema.parse({ ...base, title: '  Hi  ' }).title).toBe('Hi')
    expect(artworkFieldsSchema.safeParse({ ...base, title: 'x'.repeat(121) }).success).toBe(false)
  })
  it('limits description to 2000 chars and allows it to be omitted', () => {
    expect(artworkFieldsSchema.safeParse({ ...base, description: 'x'.repeat(2001) }).success).toBe(false)
    expect(artworkFieldsSchema.parse({ ...base, description: undefined }).description).toBeNull()
    expect(artworkFieldsSchema.parse({ ...base, description: '   ' }).description).toBeNull()
  })
  it('bounds price to 1..1,000,000 with at most 2 decimals', () => {
    expect(artworkFieldsSchema.safeParse({ ...base, price: 0.5 }).success).toBe(false)
    expect(artworkFieldsSchema.safeParse({ ...base, price: 1_000_001 }).success).toBe(false)
    expect(artworkFieldsSchema.safeParse({ ...base, price: 10.555 }).success).toBe(false)
    expect(artworkFieldsSchema.parse({ ...base, price: 10.55 }).price).toBe(10.55)
    expect(artworkFieldsSchema.parse({ ...base, price: 1_000_000 }).price).toBe(1_000_000)
  })
  it('accepts a numeric string price from a form', () => {
    expect(artworkFieldsSchema.parse({ ...base, price: '45.50' }).price).toBe(45.5)
    expect(artworkFieldsSchema.safeParse({ ...base, price: '' }).success).toBe(false)
  })
  it('rejects unknown status and watermark', () => {
    expect(artworkFieldsSchema.safeParse({ ...base, status: 'sold' }).success).toBe(false)
    expect(artworkFieldsSchema.safeParse({ ...base, watermark: 'tiled' }).success).toBe(false)
  })
})

describe('artworkFieldsSchema error reporting', () => {
  it('reports a missing price alongside other field errors', () => {
    const r = artworkFieldsSchema.safeParse({ ...base, title: '', medium: '', price: undefined })
    expect(r.error?.issues.map((i) => i.path[0]).sort()).toEqual(['medium', 'price', 'title'])
  })
})
