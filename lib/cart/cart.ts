import type { ArtworkCard } from '@/lib/supabase/types'

export const CART_STORAGE_KEY = 'cart:v1'
export const MAX_CART_IDS = 100

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

/** Keeps valid, unique UUIDs (in order), capped at MAX_CART_IDS. */
export function sanitizeIds(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  return [...new Set(input.filter(isUuid))].slice(0, MAX_CART_IDS)
}

export function addId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids : [...ids, id]
}

export function removeId(ids: string[], id: string): string[] {
  return ids.filter((x) => x !== id)
}

/** Remote order first, then local ids that are new. */
export function mergeCarts(local: string[], remote: string[]): string[] {
  return [...new Set([...remote, ...local])]
}

/** Sums the prices of for_sale items only. */
export function cartTotal(items: Pick<ArtworkCard, 'price' | 'status'>[]): number {
  return items.reduce((sum, i) => (i.status === 'for_sale' && i.price !== null ? sum + i.price : sum), 0)
}

/** Splits ids into the cards that still exist and the ids that are gone. */
export function reconcile(ids: string[], found: ArtworkCard[]): { items: ArtworkCard[]; missing: string[] } {
  const byId = new Map(found.map((c) => [c.id, c]))
  return {
    items: ids.flatMap((id) => byId.get(id) ?? []),
    missing: ids.filter((id) => !byId.has(id)),
  }
}
