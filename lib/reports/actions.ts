'use server'

import { createServerSupabase, getCurrentUser } from '@/lib/supabase/server'
import { reportSchema, type ReportInput } from './schema'

export type SubmitReportResult = { ok: true } | { ok: false; error: 'invalid' }

/** Files a report as the signed-in user, or anonymously. Reports are insert-only under RLS. */
export async function submitReport(input: ReportInput): Promise<SubmitReportResult> {
  const parsed = reportSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'invalid' }
  const { artworkId, reason, note } = parsed.data

  const user = await getCurrentUser()
  const supabase = await createServerSupabase()
  // No .select(): the table has no read policy, so returning rows would fail.
  const { error } = await supabase.from('reports').insert({
    artwork_id: artworkId,
    reason,
    note: note || null,
    reporter_id: user?.id ?? null,
  })
  if (error) return { ok: false, error: 'invalid' }
  return { ok: true }
}
