import { describe, it, expect } from 'vitest'
import { addId, removeId, mergeCarts, cartTotal, reconcile, sanitizeIds } from '@/lib/cart/cart'
import type { ArtworkCard } from '@/lib/supabase/types'

const card = (id: string, price: number | null, status: ArtworkCard['status'] = 'for_sale') =>
  ({ id, price, status }) as ArtworkCard

describe('cart helpers', () => {
  it('addId appends without duplicating', () => {
    expect(addId(['a'], 'a')).toEqual(['a'])
    expect(addId(['a'], 'b')).toEqual(['a', 'b'])
  })
  it('removeId removes', () => {
    expect(removeId(['a', 'b'], 'a')).toEqual(['b'])
  })
  it('mergeCarts puts remote first then new local ids', () => {
    expect(mergeCarts(['b', 'c'], ['a', 'b'])).toEqual(['a', 'b', 'c'])
  })
  it('cartTotal sums only for_sale prices', () => {
    expect(cartTotal([card('a', 10), card('b', 5, 'price_on_request'), card('c', 2.5), card('d', null)])).toBe(12.5)
  })
  it('reconcile drops missing ids', () => {
    const a = card('a', 10)
    expect(reconcile(['a', 'gone'], [a])).toEqual({ items: [a], missing: ['gone'] })
  })
  it('sanitizeIds keeps unique valid uuids and caps at 100', () => {
    const u = '11111111-1111-4111-8111-111111111111'
    expect(sanitizeIds([u, u, 'nope', 5])).toEqual([u])
    expect(sanitizeIds('x')).toEqual([])
    const many = Array.from({ length: 150 }, (_, i) => `11111111-1111-4111-8111-${String(i).padStart(12, '0')}`)
    expect(sanitizeIds(many)).toHaveLength(100)
  })
})
