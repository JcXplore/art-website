// @vitest-environment node
import { existsSync } from 'node:fs'
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

vi.mock('server-only', () => ({}))
type TestUser = { id: string; email: string; handle: string; displayName: string }
let currentUser: TestUser | null = null
let userClient: SupabaseClient<Database>
vi.mock('@/lib/supabase/server', () => ({
  getCurrentUser: async () => currentUser,
  createServerSupabase: async () => userClient,
}))

const { getCartIds, addCartItem, removeCartItem, mergeCart, getCartCards, joinCheckoutWaitlist } = await import(
  '@/lib/cart/actions'
)

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const opts = { auth: { persistSession: false, autoRefreshToken: false } }

describe.skipIf(!process.env.SUPABASE_LOCAL)('cart (local Supabase)', () => {
  let admin: SupabaseClient<Database>
  let user: TestUser
  let sale: string[] = []
  let notForSale: string

  beforeAll(async () => {
    admin = createClient<Database>(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts)
    const handle = `ct_${Date.now().toString(36)}`
    const email = `${handle}@example.test`
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: 'integration-pass-1',
      email_confirm: true,
      user_metadata: { handle, display_name: 'Carter' },
    })
    if (error) throw error
    user = { id: data.user.id, email, handle, displayName: 'Carter' }
    userClient = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, opts)
    const { error: signInErr } = await userClient.auth.signInWithPassword({ email, password: 'integration-pass-1' })
    if (signInErr) throw signInErr

    const { data: forSale } = await admin.from('artworks').select('id').eq('status', 'for_sale').limit(2)
    sale = (forSale ?? []).map((a) => a.id)
    const { data: other } = await admin.from('artworks').select('id').neq('status', 'for_sale').limit(1)
    notForSale = other![0].id
    expect(sale).toHaveLength(2)
  })

  afterAll(async () => {
    await admin.from('cart_items').delete().eq('user_id', user.id)
    await admin.auth.admin.deleteUser(user.id)
    await admin.from('checkout_waitlist').delete().like('email', 'cart-it-%')
  })

  it('signed out: empty cart, no writes', async () => {
    currentUser = null
    expect(await getCartIds()).toEqual([])
    expect(await addCartItem(sale[0])).toEqual([])
  })

  it('adds, ignores duplicates and non-for_sale pieces, then removes', async () => {
    currentUser = user
    expect(await addCartItem(sale[0])).toEqual([sale[0]])
    expect(await addCartItem(sale[0])).toEqual([sale[0]])
    expect(await addCartItem(notForSale)).toEqual([sale[0]])
    expect(await addCartItem('not-a-uuid')).toEqual([sale[0]])
    expect(await removeCartItem(sale[0])).toEqual([])
  })

  it('mergeCart puts remote first, adds new local ids and drops non-sellable ones', async () => {
    currentUser = user
    await addCartItem(sale[1])
    const merged = await mergeCart([sale[0], sale[1], notForSale, 'junk'])
    expect(merged).toEqual([sale[1], sale[0]])
    expect(await getCartIds()).toEqual([sale[1], sale[0]])
    expect(await mergeCart([])).toEqual([sale[1], sale[0]])
  })

  it('getCartCards validates ids and returns cards in order', async () => {
    const cards = await getCartCards([sale[1], 'junk', sale[0]])
    expect(cards.map((c) => c.id)).toEqual([sale[1], sale[0]])
  })

  it('joinCheckoutWaitlist stores the email once and returns ok for a duplicate', async () => {
    const email = `cart-it-${Date.now().toString(36)}@example.test`
    expect(await joinCheckoutWaitlist(email)).toEqual({ ok: true })
    expect(await joinCheckoutWaitlist(email.toUpperCase())).toEqual({ ok: true })
    const { count } = await admin.from('checkout_waitlist').select('*', { count: 'exact', head: true }).eq('email', email)
    expect(count).toBe(1)
  })
})
