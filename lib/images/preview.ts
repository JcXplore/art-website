import path from 'node:path'
import sharp, { type Metadata, type OverlayOptions, type Sharp } from 'sharp'
import { MAX_INPUT_PIXELS, siteConfig } from '@/lib/config'
import type { WatermarkMode } from '@/lib/supabase/types'

export type InvalidImageCode = 'not_image' | 'unsupported_type' | 'too_small' | 'too_large'

export class InvalidImageError extends Error {
  readonly code: InvalidImageCode
  constructor(code: InvalidImageCode, message?: string) {
    super(message ?? code)
    this.name = 'InvalidImageError'
    this.code = code
  }
}

export type RenderOptions = { watermark: WatermarkMode; artistName: string }
export type RenderResult = {
  preview: Buffer
  thumb: Buffer
  width: number
  height: number
  format: 'jpeg' | 'png'
}

const CREAM = '#F3EEE6'

/** Bundled OFL font, so the watermark renders the same on hosts with no system fonts (e.g. Vercel). */
export const WATERMARK_FONT_FILE = path.join(process.cwd(), 'assets/fonts/CormorantGaramond-Regular.ttf')
const WATERMARK_FONT = 'Cormorant Garamond'

const open = (input: Buffer) => sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })

/** Escapes text for Pango markup (the same entities as XML). */
function escapeMarkup(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

async function textLayer(name: string, fontSize: number, colour: string): Promise<{ input: Buffer; w: number; h: number }> {
  const { data, info } = await sharp({
    text: {
      text: `<span foreground="${colour}" alpha="35%">${escapeMarkup(name)}</span>`,
      font: `${WATERMARK_FONT} ${fontSize}`,
      fontfile: WATERMARK_FONT_FILE,
      dpi: 72,
      rgba: true,
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true })
  return { input: data, w: info.width, h: info.height }
}

/**
 * The artist's name, faint, in the bottom-right corner, with a soft dark
 * shadow so it reads on light and dark work. Layers are clipped to the image
 * (a very wide, short image may not fit the whole name).
 */
async function watermarkOverlays(w: number, h: number, artistName: string): Promise<OverlayOptions[]> {
  const long = Math.max(w, h)
  const fontSize = Math.max(8, Math.round(long * 0.022))
  const inset = Math.round(long * 0.025)
  const layers = await Promise.all([
    textLayer(artistName, fontSize, '#2B201C').then((l) => ({ ...l, dx: 1 })),
    textLayer(artistName, fontSize, '#FFFFFF').then((l) => ({ ...l, dx: 0 })),
  ])
  return Promise.all(
    layers.map(async ({ input, w: tw, h: th, dx }) => {
      const cw = Math.min(tw, w)
      const ch = Math.min(th, h)
      const clipped = cw < tw || ch < th ? await sharp(input).extract({ left: 0, top: 0, width: cw, height: ch }).toBuffer() : input
      return {
        input: clipped,
        left: Math.min(w - cw, Math.max(0, w - inset - tw + dx)),
        top: Math.min(h - ch, Math.max(0, h - inset - th + dx)),
      }
    }),
  )
}

async function derive(
  img: Sharp,
  w: number,
  h: number,
  longSide: number,
  quality: number,
  watermarkName: string | null,
): Promise<{ data: Buffer; width: number; height: number }> {
  const scale = Math.min(1, longSide / Math.max(w, h))
  const outW = Math.max(1, Math.round(w * scale))
  const outH = Math.max(1, Math.round(h * scale))
  img = img
    .rotate()
    .flatten({ background: CREAM })
    .resize({ width: outW, height: outH, fit: 'inside', withoutEnlargement: true })
  if (watermarkName) img = img.composite(await watermarkOverlays(outW, outH, watermarkName))
  const { data, info } = await img.jpeg({ quality, mozjpeg: true }).toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

const tooLarge = () =>
  new InvalidImageError('too_large', `Images must be under ${MAX_INPUT_PIXELS / 1_000_000} megapixels`)

export async function renderDerivatives(input: Buffer, opts: RenderOptions): Promise<RenderResult> {
  let meta: Metadata
  try {
    meta = await open(input).metadata()
  } catch (e) {
    if (e instanceof Error && /pixel limit/i.test(e.message)) throw tooLarge()
    throw new InvalidImageError('not_image', 'File is not a readable image')
  }
  if (meta.format !== 'jpeg' && meta.format !== 'png') {
    throw new InvalidImageError('unsupported_type', 'Only JPG and PNG are supported')
  }
  if (!meta.width || !meta.height) {
    throw new InvalidImageError('not_image', 'Image has no dimensions')
  }
  // Checked from the header, before anything is decoded (sharp's own
  // limitInputPixels backs this up on every decode).
  if (meta.width * meta.height > MAX_INPUT_PIXELS) {
    throw tooLarge()
  }
  const swap = (meta.orientation ?? 1) >= 5
  const width = swap ? meta.height : meta.width
  const height = swap ? meta.width : meta.height
  if (Math.max(width, height) < siteConfig.uploadMinLongSide) {
    throw new InvalidImageError('too_small', `Long side must be at least ${siteConfig.uploadMinLongSide}px`)
  }
  const name = opts.watermark === 'corner' && opts.artistName.trim() ? opts.artistName.trim() : null
  // One full decode of the original: the thumbnail is made from the preview,
  // which already carries the watermark.
  const preview = await derive(open(input), width, height, siteConfig.previewLongSide, 82, name)
  const thumb = await derive(open(preview.data), preview.width, preview.height, siteConfig.thumbLongSide, 78, null)
  return { preview: preview.data, thumb: thumb.data, width, height, format: meta.format }
}
