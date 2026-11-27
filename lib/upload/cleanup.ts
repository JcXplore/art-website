import 'server-only'
import { createAdminSupabase } from '@/lib/supabase/admin'

/** Signed upload URLs live 2 h, but a finalize normally follows within seconds. */
export const ABANDONED_AFTER_MS = 60 * 60 * 1000
const PAGE = 1000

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
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await bucket.list(userId, { limit: PAGE, offset })
    if (error) throw new Error(`originals list failed: ${error.message}`)
    for (const o of data) {
      // Folders come back with a null id; skip them.
      if (o.id && o.created_at && Date.parse(o.created_at) < cutoff) old.push(`${userId}/${o.name}`)
    }
    if (data.length < PAGE) break
  }
  if (!old.length) return 0

  // Fetch the artist's own paths and diff in memory: an .in() filter with every
  // old path would put the whole catalogue in the URL and overflow it. Paged,
  // because PostgREST caps rows per response (max_rows) and a truncated list
  // would make live originals look orphaned.
  const kept = new Set<string>()
  for (let from = 0; ; from += PAGE) {
    const { data: rows, error } = await admin
      .from('artworks')
      .select('original_path')
      .eq('artist_id', userId)
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw new Error(`artworks lookup failed: ${error.message}`)
    for (const r of rows) kept.add(r.original_path)
    if (rows.length < PAGE) break
  }
  const orphans = old.filter((p) => !kept.has(p))
  if (!orphans.length) return 0

  const { data: removed, error: removeError } = await bucket.remove(orphans)
  if (removeError) throw new Error(`originals cleanup failed: ${removeError.message}`)
  return removed.length
}
