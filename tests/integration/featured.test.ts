// @vitest-environment node
import { existsSync } from 'node:fs'
import { describe, it, expect, vi, beforeAll } from 'vitest'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

vi.mock('server-only', () => ({}))
let anon: SupabaseClient<Database>
vi.mock('@/lib/supabase/server', () => ({
  getCurrentUser: async () => null,
  createServerSupabase: async () => anon,
}))

const { getFeaturedArtworks } = await import('@/lib/data/artworks')
const { getFeaturedArtists } = await import('@/lib/data/artists')
const { siteConfig } = await import('@/lib/config')

describe.skipIf(!process.env.SUPABASE_LOCAL)('featured (local Supabase, anon)', () => {
  beforeAll(() => {
    anon = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  })

  it('getFeaturedArtworks returns up to featuredCount mapped cards with no duplicates', async () => {
    const cards = await getFeaturedArtworks()
    expect(cards.length).toBeGreaterThan(0)
    expect(cards.length).toBeLessThanOrEqual(siteConfig.featuredCount)
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length)
    expect(cards[0].thumbUrl).toMatch(/\/storage\/v1\/object\/public\/previews\//)
  })

  it('getFeaturedArtists returns up to featuredArtistsCount artists, each with work', async () => {
    const artists = await getFeaturedArtists()
    expect(artists.length).toBeGreaterThan(0)
    expect(artists.length).toBeLessThanOrEqual(siteConfig.featuredArtistsCount)
    for (const a of artists) expect(a.artworkCount).toBeGreaterThan(0)
  })
})
