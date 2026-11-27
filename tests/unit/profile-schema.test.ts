import { describe, it, expect } from 'vitest'
import { linksFromFormData, profileErrorsOf, profileSchema } from '@/lib/account/schema'

const base = { displayName: 'Ada', bio: '', links: [] }

describe('profileSchema', () => {
  it('accepts a 1–60 character display name and rejects empty or 61', () => {
    expect(profileSchema.safeParse({ ...base, displayName: 'x'.repeat(60) }).success).toBe(true)
    expect(profileSchema.safeParse({ ...base, displayName: '   ' }).success).toBe(false)
    expect(profileSchema.safeParse({ ...base, displayName: 'x'.repeat(61) }).success).toBe(false)
  })

  it('accepts a 500-character bio, rejects 501, and stores an empty bio as null', () => {
    expect(profileSchema.safeParse({ ...base, bio: 'b'.repeat(500) }).success).toBe(true)
    expect(profileSchema.safeParse({ ...base, bio: 'b'.repeat(501) }).success).toBe(false)
    expect(profileSchema.parse({ ...base, bio: '  ' }).bio).toBeNull()
  })

  it('accepts up to three https links and rejects a fourth', () => {
    const link = { label: 'Site', url: 'https://example.com' }
    expect(profileSchema.safeParse({ ...base, links: [link, link, link] }).success).toBe(true)
    expect(profileSchema.safeParse({ ...base, links: [link, link, link, link] }).success).toBe(false)
  })

  it('rejects non-https and malformed URLs', () => {
    for (const url of ['http://example.com', 'javascript:alert(1)', 'example.com', 'https://']) {
      const r = profileSchema.safeParse({ ...base, links: [{ label: 'Site', url }] })
      expect(r.success, url).toBe(false)
    }
  })

  it('requires a label on each link', () => {
    expect(profileSchema.safeParse({ ...base, links: [{ label: ' ', url: 'https://example.com' }] }).success).toBe(false)
  })

  it('reports link errors under links.<index>.<field>', () => {
    const r = profileSchema.safeParse({ ...base, links: [{ label: 'Ok', url: 'https://a.com' }, { label: 'Bad', url: 'http://b.com' }] })
    expect(r.success).toBe(false)
    if (!r.success) expect(profileErrorsOf(r.error)['links.1.url']).toBe('Links must start with https://')
  })
})

describe('linksFromFormData', () => {
  it('pairs labels with URLs and drops rows left blank', () => {
    const fd = new FormData()
    for (const [label, url] of [['Shop', 'https://shop.example'], ['', ''], ['Blog', ' https://blog.example ']]) {
      fd.append('linkLabel', label)
      fd.append('linkUrl', url)
    }
    expect(linksFromFormData(fd)).toEqual([
      { label: 'Shop', url: 'https://shop.example' },
      { label: 'Blog', url: 'https://blog.example' },
    ])
  })
})
