import { createServerSupabase } from '@/lib/supabase/server'
import type { ArtworkCard, ArtworkCardRow } from '@/lib/supabase/types'
import { siteConfig } from '@/lib/config'
import type { GalleryParams } from '@/lib/gallery/params'

const supabaseUrl = () => process.env.NEXT_PUBLIC_SUPABASE_URL!

/** Public URL of an object in the `previews` bucket. Originals are never exposed. */
export function previewPublicUrl(path: string): string {
  const encoded = path.split('/').map(encodeURIComponent).join('/')
  return `${supabaseUrl()}/storage/v1/object/public/previews/${encoded}`
}

type MaybeRow = { [K in keyof ArtworkCardRow]: ArtworkCardRow[K] | null }

/** Maps a view row to an ArtworkCard; returns null when the row is unusable. */
export function toArtworkCard(row: MaybeRow): ArtworkCard | null {
  if (!row.id || !row.preview_path || !row.thumb_path || !row.artist_id) return null
  return {
    id: row.id,
    title: row.title ?? 'Untitled',
    artistId: row.artist_id,
    artistName: row.artist_name ?? '',
    artistHandle: row.artist_handle ?? '',
    previewUrl: previewPublicUrl(row.preview_path),
    thumbUrl: previewPublicUrl(row.thumb_path),
    width: row.width ?? 4,
    height: row.height ?? 3,
    price: row.price ?? null,
    currency: row.currency ?? 'USD',
    status: row.status ?? 'not_for_sale',
    medium: row.medium ?? 'other',
    styles: row.styles ?? [],
    likeCount: Number(row.like_count ?? 0),
    createdAt: row.created_at ?? new Date(0).toISOString(),
  }
}

export async function getArtworkCardsByIds(ids: string[]): Promise<ArtworkCard[]> {
  if (ids.length === 0) return []
  const supabase = await createServerSupabase()
  const { data, error } = await supabase.from('artwork_cards').select('*').in('id', ids)
  if (error) throw error
  const byId = new Map<string, ArtworkCard>()
  for (const row of data ?? []) {
    const card = toArtworkCard(row)
    if (card) byId.set(card.id, card)
  }
  // Keep the caller's order; drop ids that no longer exist.
  return ids.flatMap((id) => byId.get(id) ?? [])
}

/** Ids per `in.(...)` request, so long lists don't overflow the request URL. */
const ID_CHUNK = 100

/** Which of `ids` the user has liked. */
export async function getLikedIds(userId: string, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set()
  const supabase = await createServerSupabase()
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += ID_CHUNK) chunks.push(ids.slice(i, i + ID_CHUNK))
  const results = await Promise.all(
    chunks.map(async (chunk) => {
      const { data, error } = await supabase
        .from('likes')
        .select('artwork_id')
        .eq('user_id', userId)
        .in('artwork_id', chunk)
      if (error) throw error
      return (data ?? []).map((r) => r.artwork_id)
    }),
  )
  return new Set(results.flat())
}

/**
 * Escapes free text for use as an ilike pattern inside a PostgREST `or=(...)`
 * filter. LIKE wildcards (`%`, `_`, `\\`) are backslash-escaped, then the
 * pattern is double-quoted so commas, parentheses and dots stay literal.
 * PostgREST also turns `*` into `%`, so a literal `*` becomes the one-char
 * wildcard `_` (which still matches it).
 */
export function ilikeOrPattern(q: string): string {
  const like = q.replace(/[\\%_]/g, '\\$&').replace(/\*/g, '_')
  const quoted = `%${like}%`.replace(/[\\"]/g, '\\$&')
  return `"${quoted}"`
}

export async function getGalleryPage(
  p: GalleryParams,
): Promise<{ items: ArtworkCard[]; total: number; pageCount: number }> {
  const supabase = await createServerSupabase()
  const size = siteConfig.galleryPageSize
  const from = (p.page - 1) * size

  let query = supabase.from('artwork_cards').select('*', { count: 'exact' })
  if (p.medium) query = query.eq('medium', p.medium)
  if (p.styles.length) query = query.contains('styles', p.styles)
  if (p.q) {
    const pattern = ilikeOrPattern(p.q)
    query = query.or(`title.ilike.${pattern},artist_name.ilike.${pattern}`)
  }
  query = (
    p.sort === 'most_liked'
      ? query.order('like_count', { ascending: false }).order('created_at', { ascending: false })
      : query.order('created_at', { ascending: false })
  ).order('id')

  const { data, count, error } = await query.range(from, from + size - 1)
  if (error) {
    // PGRST103: page is past the last row. Report the real total with no items.
    if (error.code === 'PGRST103') {
      const { count: total } = await query.range(0, 0)
      return { items: [], total: total ?? 0, pageCount: Math.ceil((total ?? 0) / size) }
    }
    throw error
  }
  const total = count ?? 0
  const items = (data ?? []).flatMap((row) => toArtworkCard(row) ?? [])
  return { items, total, pageCount: Math.ceil(total / size) }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ArtworkDetail = ArtworkCard & { description: string | null; artistBio: string | null }

/** One artwork with its description and the artist's bio; null for unknown or malformed ids. */
export async function getArtwork(id: string): Promise<ArtworkDetail | null> {
  if (!UUID_RE.test(id)) return null
  const supabase = await createServerSupabase()
  const { data: row, error } = await supabase.from('artwork_cards').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  const card = row ? toArtworkCard(row) : null
  if (!card) return null
  const [{ data: art }, { data: profile }] = await Promise.all([
    supabase.from('artworks').select('description').eq('id', id).maybeSingle(),
    supabase.from('profiles').select('bio').eq('id', card.artistId).maybeSingle(),
  ])
  return { ...card, description: art?.description ?? null, artistBio: profile?.bio ?? null }
}

/** Up to `limit` other artworks by the same artist, newest first. */
export async function getMoreFromArtist(artistId: string, excludeId: string, limit = 4): Promise<ArtworkCard[]> {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('artwork_cards')
    .select('*')
    .eq('artist_id', artistId)
    .neq('id', excludeId)
    .order('created_at', { ascending: false })
    .order('id')
    .limit(limit)
  if (error) throw error
  return (data ?? []).flatMap((r) => toArtworkCard(r) ?? [])
}

/** Home page picks: most-liked in the last week, topped up with the newest. */
export async function getFeaturedArtworks(): Promise<ArtworkCard[]> {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase.rpc('featured_artworks', {
    p_limit: siteConfig.featuredCount,
    p_days: siteConfig.featuredWindowDays,
  })
  if (error) throw error
  return (data ?? []).flatMap((r) => toArtworkCard(r) ?? [])
}
