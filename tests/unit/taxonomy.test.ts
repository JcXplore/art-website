import { describe, it, expect } from 'vitest'
import { MEDIUMS, STYLES, isMedium, isStyle, mediumLabel, styleLabel } from '@/lib/taxonomy'
import { siteConfig } from '@/lib/config'

describe('taxonomy', () => {
  it('lists mediums in order', () => {
    expect(MEDIUMS.map((m) => m.label)).toEqual([
      'Digital painting', 'Illustration', 'Photography', '3D render',
      'Pixel art', 'Collage / mixed media', 'Graphic design', 'Other',
    ])
  })
  it('uses medium values matching the DB enum', () => {
    expect(MEDIUMS.map((m) => m.value)).toEqual([
      'digital_painting', 'illustration', 'photography', 'render_3d',
      'pixel_art', 'collage_mixed', 'graphic_design', 'other',
    ])
  })
  it('lists styles in order', () => {
    expect(STYLES.map((s) => s.label)).toEqual([
      'Abstract', 'Figurative', 'Portrait', 'Landscape', 'Surreal', 'Minimal',
      'Fantasy', 'Classical', 'Pop', 'Dark', 'Botanical', 'Architectural',
    ])
  })
  it('guards and labels', () => {
    expect(isMedium('photography')).toBe(true)
    expect(isMedium('oil')).toBe(false)
    expect(isStyle('surreal')).toBe(true)
    expect(isStyle('oil')).toBe(false)
    expect(mediumLabel('pixel_art')).toBe('Pixel art')
    expect(styleLabel('pop')).toBe('Pop')
  })
})

describe('siteConfig', () => {
  it('has expected limits', () => {
    expect(siteConfig.name).toBe('[Studio Name]')
    expect(siteConfig.currency).toBe('USD')
    expect(siteConfig.uploadMaxBytes).toBe(10 * 1024 * 1024)
    expect(siteConfig.artistStorageLimitBytes).toBe(150 * 1024 * 1024)
  })
})
