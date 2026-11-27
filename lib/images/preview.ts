import sharp, { type Metadata } from 'sharp'
import { siteConfig } from '@/lib/config'
import type { WatermarkMode } from '@/lib/supabase/types'

export type InvalidImageCode = 'not_image' | 'unsupported_type' | 'too_small'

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

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function watermarkSvg(w: number, h: number, artistName: string): Buffer {
  const long = Math.max(w, h)
  const fontSize = Math.max(8, Math.round(long * 0.022))
  const inset = Math.round(long * 0.025)
  const x = w - inset
  const y = h - inset
  const name = escapeXml(artistName)
  const attrs = `font-family="Georgia, serif" font-size="${fontSize}" text-anchor="end"`
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">` +
      `<text x="${x + 1}" y="${y + 1}" ${attrs} fill="#2B201C" fill-opacity="0.35">${name}</text>` +
      `<text x="${x}" y="${y}" ${attrs} fill="#FFFFFF" fill-opacity="0.35">${name}</text>` +
      `</svg>`,
  )
}

async function derive(
  input: Buffer,
  w: number,
  h: number,
  longSide: number,
  quality: number,
  opts: RenderOptions,
): Promise<Buffer> {
  const scale = Math.min(1, longSide / Math.max(w, h))
  const outW = Math.max(1, Math.round(w * scale))
  const outH = Math.max(1, Math.round(h * scale))
  let img = sharp(input)
    .rotate()
    .flatten({ background: CREAM })
    .resize({ width: outW, height: outH, fit: 'inside', withoutEnlargement: true })
  if (opts.watermark === 'corner' && opts.artistName.trim()) {
    img = img.composite([{ input: watermarkSvg(outW, outH, opts.artistName.trim()) }])
  }
  return img.jpeg({ quality, mozjpeg: true }).toBuffer()
}

export async function renderDerivatives(input: Buffer, opts: RenderOptions): Promise<RenderResult> {
  let meta: Metadata
  try {
    meta = await sharp(input).metadata()
  } catch {
    throw new InvalidImageError('not_image', 'File is not a readable image')
  }
  if (meta.format !== 'jpeg' && meta.format !== 'png') {
    throw new InvalidImageError('unsupported_type', 'Only JPG and PNG are supported')
  }
  if (!meta.width || !meta.height) {
    throw new InvalidImageError('not_image', 'Image has no dimensions')
  }
  const swap = (meta.orientation ?? 1) >= 5
  const width = swap ? meta.height : meta.width
  const height = swap ? meta.width : meta.height
  if (Math.max(width, height) < siteConfig.uploadMinLongSide) {
    throw new InvalidImageError('too_small', `Long side must be at least ${siteConfig.uploadMinLongSide}px`)
  }
  const [preview, thumb] = await Promise.all([
    derive(input, width, height, siteConfig.previewLongSide, 82, opts),
    derive(input, width, height, siteConfig.thumbLongSide, 78, opts),
  ])
  return { preview, thumb, width, height, format: meta.format }
}
