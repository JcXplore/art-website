import { createServerSupabase } from '@/lib/supabase/server'
import type { ArtistCard, ArtworkCard, Database } from '@/lib/supabase/types'
import { siteConfig } from '@/lib/config'
import { parseStoredLinks, type ProfileLink } from '@/lib/account/schema'
import { getArtworkCardsByIds, previewPublicUrl, toArtworkCard } from './artworks'

type ArtistRow = Database['public']['Views']['artist_cards']['Row']

/** Public avatar URL, versioned so a replaced avatar.jpg isn't served from cache. */
export function avatarPublicUrl(path: string | null, updatedAt: string | null): string | null {
  if (!path) return null
  const v = updatedAt ? Date.parse(updatedAt) : NaN
  return Number.isFinite(v) ? `${previewPublicUrl(path)}?v=${v}` : previewPublicUrl(path)
}

function toArtistCard(row: ArtistRow): ArtistCard {
  return {
    id: row.id,
    handle: row.handle,
    displayName: row.display_name,
    avatarUrl: avatarPublicUrl(row.avatar_path, row.avatar_updated_at),
    bio: row.bio,
    artworkCount: Number(row.artwork_count ?? 0),
  }
}

/** Directory page: artists with at least one artwork, newest artists first. */
export async function getArtists(page: number): Promise<{ items: ArtistCard[]; pageCount: number }> {
  const supabase = await createServerSupabase()
  const size = siteConfig.artistsPageSize
  const from = (Math.max(1, Math.floor(page) || 1) - 1) * size
  const query = supabase
    .from('artist_cards')
    .select('*', { count: 'exact' })
    .gt('artwork_count', 0)
    .order('created_at', { ascending: false })
    .order('id')
  const { data, count, error } = await query.range(from, from + size - 1)
  if (error) {
    // PGRST103: page past the last row.
    if (error.code === 'PGRST103') {
      const { count: total } = await query.range(0, 0)
      return { items: [], pageCount: Math.ceil((total ?? 0) / size) }
    }
    throw error
  }
  return { items: (data ?? []).map(toArtistCard), pageCount: Math.ceil((count ?? 0) / size) }
}

export type ArtistProfile = ArtistCard & { links: ProfileLink[] }

/** Any profile by handle (including artists with no work yet); null if unknown. */
export async function getArtistByHandle(handle: string): Promise<ArtistProfile | null> {
  if (!/^[a-z0-9_]{3,30}$/i.test(handle)) return null
  const supabase = await createServerSupabase()
  const { data, error } = await supabase.from('artist_cards').select('*').eq('handle', handle).maybeSingle()
  if (error) throw error
  return data ? { ...toArtistCard(data), links: parseStoredLinks(data.links) } : null
}

/** One page of an artist's artworks, newest first (gallery page size). */
export async function getArtistArtworks(
  artistId: string,
  page: number,
): Promise<{ items: ArtworkCard[]; pageCount: number }> {
  const supabase = await createServerSupabase()
  const size = siteConfig.galleryPageSize
  const from = (Math.max(1, Math.floor(page) || 1) - 1) * size
  const query = supabase
    .from('artwork_cards')
    .select('*', { count: 'exact' })
    .eq('artist_id', artistId)
    .order('created_at', { ascending: false })
    .order('id')
  const { data, count, error } = await query.range(from, from + size - 1)
  if (error) {
    // PGRST103: page past the last row.
    if (error.code === 'PGRST103') {
      const { count: total } = await query.range(0, 0)
      return { items: [], pageCount: Math.ceil((total ?? 0) / size) }
    }
    throw error
  }
  return { items: (data ?? []).flatMap((r) => toArtworkCard(r) ?? []), pageCount: Math.ceil((count ?? 0) / size) }
}

const LIKED_CHUNK = 100

/** The user's liked artworks, most recently liked first. Likes are owner-only under RLS. */
export async function getLikedArtworks(userId: string): Promise<ArtworkCard[]> {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('likes')
    .select('artwork_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .order('artwork_id')
  if (error) throw error
  const ids = (data ?? []).map((r) => r.artwork_id)
  // Chunk so a long board doesn't overflow the `in.(...)` request URL.
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += LIKED_CHUNK) chunks.push(ids.slice(i, i + LIKED_CHUNK))
  return (await Promise.all(chunks.map(getArtworkCardsByIds))).flat()
}

/** Home page artists: most-liked work in the last week, topped up with the newest artists. */
export async function getFeaturedArtists(): Promise<ArtistCard[]> {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase.rpc('featured_artists', {
    p_limit: siteConfig.featuredArtistsCount,
    p_days: siteConfig.featuredWindowDays,
  })
  if (error) throw error
  return (data ?? []).map(toArtistCard)
}
