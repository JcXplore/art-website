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

const { submitReport } = await import('@/lib/reports/actions')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const opts = { auth: { persistSession: false, autoRefreshToken: false } }

describe.skipIf(!process.env.SUPABASE_LOCAL)('reports (local Supabase)', () => {
  let admin: SupabaseClient<Database>
  let user: TestUser
  let artworkId: string
  const marker = `it-${Date.now().toString(36)}`

  beforeAll(async () => {
    admin = createClient<Database>(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts)
    const handle = `rp_${Date.now().toString(36)}`
    const email = `${handle}@example.test`
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: 'integration-pass-1',
      email_confirm: true,
      user_metadata: { handle, display_name: 'Reporter' },
    })
    if (error) throw error
    user = { id: data.user.id, email, handle, displayName: 'Reporter' }
    const { data: art } = await admin.from('artworks').select('id').limit(1).single()
    artworkId = art!.id
  })

  afterAll(async () => {
    await admin.from('reports').delete().like('note', `${marker}%`)
    await admin.auth.admin.deleteUser(user.id)
  })

  it('anonymous reports are stored with a null reporter', async () => {
    currentUser = null
    userClient = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, opts)
    expect(await submitReport({ artworkId, reason: 'spam', note: `${marker} anon` })).toEqual({ ok: true })
    const { data } = await admin.from('reports').select('*').eq('note', `${marker} anon`).single()
    expect(data).toMatchObject({ artwork_id: artworkId, reason: 'spam', reporter_id: null })
  })

  it('signed-in reports carry the reporter id', async () => {
    currentUser = user
    userClient = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, opts)
    const { error } = await userClient.auth.signInWithPassword({ email: user.email, password: 'integration-pass-1' })
    if (error) throw error
    expect(await submitReport({ artworkId, reason: 'copyright', note: `${marker} authed` })).toEqual({ ok: true })
    const { data } = await admin.from('reports').select('*').eq('note', `${marker} authed`).single()
    expect(data?.reporter_id).toBe(user.id)
  })

  it('rejects an invalid reason and stores nothing', async () => {
    currentUser = null
    const bad = { artworkId, reason: 'boring', note: `${marker} bad` } as never
    expect(await submitReport(bad)).toEqual({ ok: false, error: 'invalid' })
    const { count } = await admin.from('reports').select('*', { count: 'exact', head: true }).eq('note', `${marker} bad`)
    expect(count).toBe(0)
  })

  it('returns invalid for an unknown artwork id', async () => {
    currentUser = null
    const res = await submitReport({ artworkId: '00000000-0000-4000-8000-000000000000', reason: 'spam' })
    expect(res).toEqual({ ok: false, error: 'invalid' })
  })
})
