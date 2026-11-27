'use server'

import { z } from 'zod'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { createServerSupabase, getCurrentUser } from '@/lib/supabase/server'
import { getArtworkCardsByIds } from '@/lib/data/artworks'
import type { ArtworkCard } from '@/lib/supabase/types'
import { isUuid, mergeCarts, sanitizeIds } from './cart'

/** Cart ids of the signed-in user in the order they were added; [] when signed out. */
export async function getCartIds(): Promise<string[]> {
  const user = await getCurrentUser()
  if (!user) return []
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('cart_items')
    .select('artwork_id')
    .eq('user_id', user.id)
    .order('added_at', { ascending: true })
  if (error) throw error
  return (data ?? []).map((r) => r.artwork_id)
}

/**
 * Adds only for_sale artworks (the insert policy enforces it too) and returns the resulting cart,
 * so a refused add simply does not appear instead of throwing.
 */
async function addForSale(ids: string[]): Promise<void> {
  const user = await getCurrentUser()
  if (!user || ids.length === 0) return
  const supabase = await createServerSupabase()
  const { data: sellable } = await supabase.from('artworks').select('id').in('id', ids).eq('status', 'for_sale')
  const rows = (sellable ?? []).map((a) => ({ user_id: user.id, artwork_id: a.id }))
  if (rows.length === 0) return
  const { error } = await supabase
    .from('cart_items')
    .upsert(rows, { onConflict: 'user_id,artwork_id', ignoreDuplicates: true })
  if (error) console.error('cart add failed', error.code)
}

export async function addCartItem(id: string): Promise<string[]> {
  if (isUuid(id)) await addForSale([id])
  return getCartIds()
}

export async function removeCartItem(id: string): Promise<string[]> {
  const user = await getCurrentUser()
  if (user && isUuid(id)) {
    const supabase = await createServerSupabase()
    const { error } = await supabase.from('cart_items').delete().eq('user_id', user.id).eq('artwork_id', id)
    if (error) throw error
  }
  return getCartIds()
}

/** Moves a signed-out cart into the account; returns the merged cart (remote order first). */
export async function mergeCart(localIds: string[]): Promise<string[]> {
  const remote = await getCartIds()
  const local = sanitizeIds(localIds)
  await addForSale(local.filter((id) => !remote.includes(id)))
  const merged = await getCartIds()
  // Keep remote order, then local additions that stuck (non-sellable ones are dropped).
  return mergeCarts(
    local.filter((id) => merged.includes(id)),
    remote,
  ).filter((id) => merged.includes(id))
}

/** Cards for cart ids (signed-out carts live in the browser, so ids come from the client). */
export async function getCartCards(ids: string[]): Promise<ArtworkCard[]> {
  return getArtworkCardsByIds(sanitizeIds(ids))
}

const emailSchema = z.string().trim().email()

export type JoinWaitlistResult = { ok: true } | { ok: false; error: 'invalid_email' }

/** Duplicates return ok so the form never reveals who already joined. */
export async function joinCheckoutWaitlist(email: string): Promise<JoinWaitlistResult> {
  const parsed = emailSchema.safeParse(email)
  if (!parsed.success) return { ok: false, error: 'invalid_email' }
  const { error } = await createAdminSupabase()
    .from('checkout_waitlist')
    .upsert({ email: parsed.data }, { onConflict: 'email', ignoreDuplicates: true })
  if (error && error.code !== '23505') console.error('checkout waitlist signup failed', error.code)
  return { ok: true }
}
