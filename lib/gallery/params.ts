import { isMedium, isStyle, type Medium, type Style } from '@/lib/taxonomy'
import { siteConfig } from '@/lib/config'

export type GallerySort = 'newest' | 'most_liked'

export type GalleryParams = {
  medium?: Medium
  styles: Style[]
  q?: string
  sort: GallerySort
  page: number
}

type RawParams = Record<string, string | string[] | undefined>

const MAX_Q = 80

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
const all = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v])

/** Parses URL search params into validated gallery params; invalid values are dropped. */
export function parseGalleryParams(sp: RawParams): GalleryParams {
  const medium = first(sp.medium)
  const styles = [...new Set(all(sp.styles).filter(isStyle))].slice(0, siteConfig.maxStyles)
  const q = first(sp.q)?.trim().slice(0, MAX_Q).trim()
  const rawPage = first(sp.page)
  const page = rawPage && /^\d+$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1
  const params: GalleryParams = {
    styles,
    sort: first(sp.sort) === 'most_liked' ? 'most_liked' : 'newest',
    page: Number.isSafeInteger(page) ? page : 1,
  }
  if (medium && isMedium(medium)) params.medium = medium
  if (q) params.q = q
  return params
}

/** Serialises params to a query string, omitting defaults (page 1, newest, empty). */
export function toSearchParams(p: GalleryParams): URLSearchParams {
  const sp = new URLSearchParams()
  if (p.medium) sp.set('medium', p.medium)
  for (const s of p.styles) sp.append('styles', s)
  if (p.q) sp.set('q', p.q)
  if (p.sort !== 'newest') sp.set('sort', p.sort)
  if (p.page > 1) sp.set('page', String(p.page))
  return sp
}
