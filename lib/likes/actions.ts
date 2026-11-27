'use server'

import { createServerSupabase, getCurrentUser } from '@/lib/supabase/server'

export type ToggleLikeResult = { ok: true; liked: boolean; count: number } | { ok: false; error: 'auth' }

/** Likes or unlikes an artwork as the signed-in user; RLS keeps rows owner-only. */
export async function toggleLike(artworkId: string): Promise<ToggleLikeResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'auth' }
  const supabase = await createServerSupabase()

  const { data: existing } = await supabase
    .from('likes')
    .select('artwork_id')
    .eq('user_id', user.id)
    .eq('artwork_id', artworkId)
    .maybeSingle()

  const liked = !existing
  const { error } = liked
    ? await supabase.from('likes').insert({ user_id: user.id, artwork_id: artworkId })
    : await supabase.from('likes').delete().eq('user_id', user.id).eq('artwork_id', artworkId)
  if (error) throw error

  const { data: count } = await supabase.rpc('artwork_like_count', { p_artwork: artworkId })
  return { ok: true, liked, count: Number(count ?? 0) }
}
