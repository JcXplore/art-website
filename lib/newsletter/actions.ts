'use server'

import { z } from 'zod'
import { createAdminSupabase } from '@/lib/supabase/admin'

const emailSchema = z.string().trim().email()

export type JoinNewsletterResult = { ok: true } | { ok: false; error: 'invalid_email' }

/** Duplicates return ok so the form never reveals who is already subscribed. */
export async function joinNewsletter(email: string): Promise<JoinNewsletterResult> {
  const parsed = emailSchema.safeParse(email)
  if (!parsed.success) return { ok: false, error: 'invalid_email' }
  const { error } = await createAdminSupabase()
    .from('newsletter_signups')
    .upsert({ email: parsed.data }, { onConflict: 'email', ignoreDuplicates: true })
  if (error && error.code !== '23505') console.error('newsletter signup failed', error.code)
  return { ok: true }
}
