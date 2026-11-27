import { describe, it, expect } from 'vitest'
import { parseGalleryParams, toSearchParams } from '@/lib/gallery/params'

describe('parseGalleryParams', () => {
  it('drops invalid values and clamps page', () => {
    expect(parseGalleryParams({ medium: 'oil', styles: ['dark', 'nope'], page: '-3', sort: 'x' })).toEqual({
      styles: ['dark'],
      sort: 'newest',
      page: 1,
    })
  })
  it('parses valid values, de-duplicates styles and trims q to 80 chars', () => {
    const p = parseGalleryParams({
      medium: 'photography',
      styles: ['dark', 'dark', 'pop'],
      q: '  ' + 'x'.repeat(100) + '  ',
      sort: 'most_liked',
      page: '3',
    })
    expect(p.medium).toBe('photography')
    expect(p.styles).toEqual(['dark', 'pop'])
    expect(p.q).toBe('x'.repeat(80))
    expect(p.sort).toBe('most_liked')
    expect(p.page).toBe(3)
  })
  it('accepts a single style string, ignores blank q and takes the first of repeated values', () => {
    expect(parseGalleryParams({ styles: 'abstract', q: '   ', page: ['2', '5'] })).toEqual({
      styles: ['abstract'],
      sort: 'newest',
      page: 2,
    })
  })
  it('treats non-numeric or fractional pages as 1', () => {
    expect(parseGalleryParams({ page: 'abc' }).page).toBe(1)
    expect(parseGalleryParams({ page: '2.5' }).page).toBe(1)
  })
})

describe('toSearchParams', () => {
  it('omits defaults', () => {
    expect(toSearchParams({ styles: [], sort: 'newest', page: 1 }).toString()).toBe('')
  })
  it('round-trips', () => {
    const p = parseGalleryParams({ medium: 'pixel_art', styles: ['dark', 'pop'], q: 'blue sky', sort: 'most_liked', page: '2' })
    const sp = toSearchParams(p)
    expect(sp.toString()).toBe('medium=pixel_art&styles=dark&styles=pop&q=blue+sky&sort=most_liked&page=2')
    const back = parseGalleryParams({
      medium: sp.get('medium') ?? undefined,
      styles: sp.getAll('styles'),
      q: sp.get('q') ?? undefined,
      sort: sp.get('sort') ?? undefined,
      page: sp.get('page') ?? undefined,
    })
    expect(back).toEqual(p)
  })
})
