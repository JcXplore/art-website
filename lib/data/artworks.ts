import { createServerSupabase } from '@/lib/supabase/server'
import type { ArtworkCard, ArtworkCardRow } from '@/lib/supabase/types'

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

export async function getLikedIds(userId: string, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set()
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('likes')
    .select('artwork_id')
    .eq('user_id', userId)
    .in('artwork_id', ids)
  if (error) throw error
  return new Set((data ?? []).map((r) => r.artwork_id))
}
