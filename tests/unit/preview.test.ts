// @vitest-environment node
import { describe, it, expect } from 'vitest'
import sharp from 'sharp'
import { renderDerivatives, InvalidImageError } from '@/lib/images/preview'
import { MAX_INPUT_PIXELS, siteConfig } from '@/lib/config'

const solid = (w: number, h: number) =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#3366aa' } })

const jpeg = (w: number, h: number) => solid(w, h).jpeg().toBuffer()

async function meta(b: Buffer) {
  const m = await sharp(b).metadata()
  return { width: m.width, height: m.height }
}

async function rejection(p: Promise<unknown>) {
  try {
    await p
  } catch (e) {
    return e
  }
  throw new Error('expected rejection')
}

const none = { watermark: 'none' as const, artistName: 'Ada' }

describe('renderDerivatives', () => {
  it('caps long side at 1600 and keeps aspect', async () => {
    const r = await renderDerivatives(await jpeg(3000, 2000), none)
    expect(await meta(r.preview)).toEqual({ width: 1600, height: 1067 })
    expect(r.width).toBe(3000)
    expect(r.height).toBe(2000)
    expect(r.format).toBe('jpeg')
  })

  it('never upscales', async () => {
    const r = await renderDerivatives(await jpeg(1300, 1250), none)
    expect(await meta(r.preview)).toEqual({ width: 1300, height: 1250 })
  })

  it('makes 480px thumb', async () => {
    const r = await renderDerivatives(await jpeg(3000, 2000), none)
    expect(await meta(r.thumb)).toEqual({ width: 480, height: 320 })
  })

  it('auto-rotates EXIF orientation 6', async () => {
    const input = await solid(2000, 1500).jpeg().withMetadata({ orientation: 6 }).toBuffer()
    expect((await sharp(input).metadata()).orientation).toBe(6)
    const r = await renderDerivatives(input, none)
    expect(r.width).toBe(1500)
    expect(r.height).toBe(2000)
    expect(await meta(r.preview)).toEqual({ width: 1200, height: 1600 })
  })

  it('flattens transparent PNG onto cream', async () => {
    const input = await sharp({
      create: { width: 1500, height: 1500, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .png()
      .toBuffer()
    const r = await renderDerivatives(input, none)
    expect(r.format).toBe('png')
    const { data, info } = await sharp(r.preview).raw().toBuffer({ resolveWithObject: true })
    const i = (10 * info.width + 10) * info.channels
    expect(Math.abs(data[i] - 243)).toBeLessThanOrEqual(3)
    expect(Math.abs(data[i + 1] - 238)).toBeLessThanOrEqual(3)
    expect(Math.abs(data[i + 2] - 230)).toBeLessThanOrEqual(3)
  })

  it('corner watermark changes only the corner', async () => {
    const input = await jpeg(2000, 1500)
    const a = await renderDerivatives(input, none)
    const b = await renderDerivatives(input, { watermark: 'corner', artistName: 'Ada Lovelace' })
    const region = async (buf: Buffer, corner: 'tl' | 'br') => {
      const { width, height } = await meta(buf)
      const w = Math.round(width! * 0.15)
      const h = Math.round(height! * 0.15)
      return sharp(buf)
        .extract({
          left: corner === 'tl' ? 0 : width! - w,
          top: corner === 'tl' ? 0 : height! - h,
          width: w,
          height: h,
        })
        .raw()
        .toBuffer()
    }
    expect((await region(a.preview, 'tl')).equals(await region(b.preview, 'tl'))).toBe(true)
    expect((await region(a.preview, 'br')).equals(await region(b.preview, 'br'))).toBe(false)
  })

  it('escapes XML in the artist name', async () => {
    const r = await renderDerivatives(await jpeg(2000, 1500), {
      watermark: 'corner',
      artistName: `<&> "Q" 'x'`,
    })
    expect((await meta(r.preview)).width).toBe(1600)
  })

  it('rejects non-images', async () => {
    const e = await rejection(renderDerivatives(Buffer.from('not an image'), none))
    expect(e).toBeInstanceOf(InvalidImageError)
    expect((e as InvalidImageError).code).toBe('not_image')
  })

  it('rejects webp/gif', async () => {
    const webp = await solid(1500, 1500).webp().toBuffer()
    const e = await rejection(renderDerivatives(webp, none))
    expect(e).toBeInstanceOf(InvalidImageError)
    expect((e as InvalidImageError).code).toBe('unsupported_type')
  })

  it('rejects long side < 1200', async () => {
    const e = await rejection(renderDerivatives(await jpeg(1199, 800), none))
    expect(e).toBeInstanceOf(InvalidImageError)
    expect((e as InvalidImageError).code).toBe('too_small')
  })

  it('rejects images over the pixel cap (decompression bombs) before decoding them', async () => {
    // 8000 × 8000 = 64 MP of one colour: a tiny file that would decode to ~190 MB.
    const bomb = await solid(8000, 8000).png({ compressionLevel: 9 }).toBuffer()
    expect(bomb.length).toBeLessThan(siteConfig.uploadMaxBytes)
    expect(8000 * 8000).toBeGreaterThan(MAX_INPUT_PIXELS)
    const e = await rejection(renderDerivatives(bomb, none))
    expect(e).toBeInstanceOf(InvalidImageError)
    expect((e as InvalidImageError).code).toBe('too_large')
  }, 30_000)

  it('the pixel cap is 50 megapixels', () => {
    expect(MAX_INPUT_PIXELS).toBe(50_000_000)
    expect(siteConfig.maxInputPixels).toBe(MAX_INPUT_PIXELS)
  })

  it('keeps the watermark on the thumbnail too', async () => {
    const input = await jpeg(2000, 1500)
    const a = await renderDerivatives(input, none)
    const b = await renderDerivatives(input, { watermark: 'corner', artistName: 'Ada Lovelace' })
    expect(a.thumb.equals(b.thumb)).toBe(false)
  })
})
