import 'server-only'
import { createAdminSupabase } from '@/lib/supabase/admin'

/** Signed upload URLs live 2 h, but a finalize normally follows within seconds. */
export const ABANDONED_AFTER_MS = 60 * 60 * 1000

/**
 * Deletes the user's originals that are over an hour old and have no artworks
 * row (uploads whose finalize never ran), so they stop counting against the
 * quota. Returns how many objects were deleted.
 */
export async function cleanupAbandonedOriginals(userId: string, now: Date = new Date()): Promise<number> {
  const admin = createAdminSupabase()
  const bucket = admin.storage.from('originals')
  const cutoff = now.getTime() - ABANDONED_AFTER_MS

  const old: string[] = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await bucket.list(userId, { limit: 1000, offset })
    if (error) throw new Error(`originals list failed: ${error.message}`)
    for (const o of data) {
      // Folders come back with a null id; skip them.
      if (o.id && o.created_at && Date.parse(o.created_at) < cutoff) old.push(`${userId}/${o.name}`)
    }
    if (data.length < 1000) break
  }
  if (!old.length) return 0

  const { data: rows, error } = await admin
    .from('artworks')
    .select('original_path')
    .eq('artist_id', userId)
    .in('original_path', old)
  if (error) throw new Error(`artworks lookup failed: ${error.message}`)
  const kept = new Set(rows.map((r) => r.original_path))
  const orphans = old.filter((p) => !kept.has(p))
  if (!orphans.length) return 0

  const { data: removed, error: removeError } = await bucket.remove(orphans)
  if (removeError) throw new Error(`originals cleanup failed: ${removeError.message}`)
  return removed.length
}
