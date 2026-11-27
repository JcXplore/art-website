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

const { toggleLike } = await import('@/lib/likes/actions')
const { getLikedIds, getArtworkCardsByIds } = await import('@/lib/data/artworks')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const opts = { auth: { persistSession: false, autoRefreshToken: false } }

describe.skipIf(!process.env.SUPABASE_LOCAL)('likes (local Supabase)', () => {
  let admin: SupabaseClient<Database>
  let user: TestUser
  let artworkId: string

  beforeAll(async () => {
    admin = createClient<Database>(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts)
    const handle = `lk_${Date.now().toString(36)}`
    const email = `${handle}@example.test`
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: 'integration-pass-1',
      email_confirm: true,
      user_metadata: { handle, display_name: 'Liker' },
    })
    if (error) throw error
    user = { id: data.user.id, email, handle, displayName: 'Liker' }
    userClient = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, opts)
    const { error: signInErr } = await userClient.auth.signInWithPassword({ email, password: 'integration-pass-1' })
    if (signInErr) throw signInErr
    const { data: art } = await admin.from('artworks').select('id').limit(1).single()
    artworkId = art!.id
    await admin.from('likes').delete().eq('user_id', user.id)
  })

  afterAll(async () => {
    await admin.from('likes').delete().eq('user_id', user.id)
    await admin.auth.admin.deleteUser(user.id)
  })

  it('unauthenticated returns auth', async () => {
    currentUser = null
    expect(await toggleLike(artworkId)).toEqual({ ok: false, error: 'auth' })
  })

  it('toggles on then off, with the count following', async () => {
    currentUser = user
    const before = await admin.rpc('artwork_like_count', { p_artwork: artworkId })
    const base = Number(before.data)
    expect(await toggleLike(artworkId)).toEqual({ ok: true, liked: true, count: base + 1 })
    expect((await getLikedIds(user.id, [artworkId])).has(artworkId)).toBe(true)
    expect(await toggleLike(artworkId)).toEqual({ ok: true, liked: false, count: base })
    expect((await getLikedIds(user.id, [artworkId])).has(artworkId)).toBe(false)
  })

  it('getLikedIds copes with 250 ids (chunked requests)', async () => {
    const { error } = await admin.from('likes').insert({ user_id: user.id, artwork_id: artworkId })
    if (error) throw error
    try {
      const ids = [...Array.from({ length: 249 }, () => crypto.randomUUID()), artworkId]
      const liked = await getLikedIds(user.id, ids)
      expect([...liked]).toEqual([artworkId])
    } finally {
      await admin.from('likes').delete().eq('user_id', user.id)
    }
  })

  it('getArtworkCardsByIds maps rows to preview/thumb public URLs, never originals', async () => {
    const cards = await getArtworkCardsByIds([artworkId])
    expect(cards).toHaveLength(1)
    expect(cards[0].id).toBe(artworkId)
    expect(cards[0].previewUrl).toContain('/storage/v1/object/public/previews/')
    expect(cards[0].thumbUrl).toContain('/storage/v1/object/public/previews/')
    expect(JSON.stringify(cards[0])).not.toContain('originals')
  })
})
