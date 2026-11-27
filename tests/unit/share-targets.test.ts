import { describe, it, expect } from 'vitest'
import { shareTargets } from '@/lib/share/targets'

const url = 'https://example.com/artwork/abc?x=1&y=2'
const image = 'https://cdn.example.com/previews/u/abc-preview.jpg'

describe('shareTargets', () => {
  const targets = shareTargets(url, 'Blue & Gold', image)

  it('lists x, facebook, pinterest, whatsapp', () => {
    expect(targets.map((t) => t.id)).toEqual(['x', 'facebook', 'pinterest', 'whatsapp'])
    for (const t of targets) expect(t.label).toBeTruthy()
  })

  it('url-encodes the page URL in every target', () => {
    for (const t of targets) expect(t.href).toContain(encodeURIComponent(url))
  })

  it('only Pinterest carries the image URL, as media', () => {
    for (const t of targets) {
      const hasImage = t.href.includes(encodeURIComponent(image))
      expect(hasImage).toBe(t.id === 'pinterest')
    }
    const pin = targets.find((t) => t.id === 'pinterest')!
    expect(new URL(pin.href).searchParams.get('media')).toBe(image)
    expect(new URL(pin.href).searchParams.get('url')).toBe(url)
  })
})
