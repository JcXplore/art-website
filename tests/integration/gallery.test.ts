// @vitest-environment node
import { existsSync } from 'node:fs'
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

vi.mock('server-only', () => ({}))
let anon: SupabaseClient<Database>
vi.mock('@/lib/supabase/server', () => ({
  getCurrentUser: async () => null,
  createServerSupabase: async () => anon,
}))

const { getGalleryPage } = await import('@/lib/data/artworks')
const { siteConfig } = await import('@/lib/config')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const opts = { auth: { persistSession: false, autoRefreshToken: false } }
const base = { styles: [] as never[], sort: 'newest' as const, page: 1 }

describe.skipIf(!process.env.SUPABASE_LOCAL)('gallery (local Supabase)', () => {
  let admin: SupabaseClient<Database>
  const tag = `gal${Date.now().toString(36)}`
  const artistName = `Zephyrine ${tag}`
  const userIds: string[] = []
  const ids: Record<'a' | 'b' | 'c', string> = { a: '', b: '', c: '' }

  async function makeUser(label: string, displayName: string) {
    const handle = `g${label}_${Date.now().toString(36)}`
    const { data, error } = await admin.auth.admin.createUser({
      email: `${handle}@example.test`,
      password: 'integration-pass-1',
      email_confirm: true,
      user_metadata: { handle, display_name: displayName },
    })
    if (error) throw error
    userIds.push(data.user.id)
    return data.user.id
  }

  function row(artist: string, title: string, over: Partial<Database['public']['Tables']['artworks']['Insert']>) {
    return {
      artist_id: artist,
      title,
      medium: 'photography' as const,
      status: 'not_for_sale' as const,
      original_path: `${artist}/o.png`,
      preview_path: `${artist}/p.jpg`,
      thumb_path: `${artist}/t.jpg`,
      width: 1600,
      height: 1200,
      stored_bytes: 1,
      ...over,
    }
  }

  beforeAll(async () => {
    admin = createClient<Database>(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts)
    anon = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, opts)
    const artist = await makeUser('a', artistName)
    const fan1 = await makeUser('f1', 'Fan One')
    const fan2 = await makeUser('f2', 'Fan Two')

    const t0 = Date.now()
    const at = (i: number) => new Date(t0 - i * 1000).toISOString()
    const { data, error } = await admin
      .from('artworks')
      .insert([
        row(artist, `${tag} Alpha`, { medium: 'photography', styles: ['dark', 'pop'], created_at: at(3) }),
        row(artist, `${tag} Beta`, { medium: 'photography', styles: ['dark'], created_at: at(2) }),
        row(artist, `${tag} Gamma`, { medium: 'illustration', styles: ['pop', 'dark'], created_at: at(1) }),
      ])
      .select('id, title')
    if (error) throw error
    for (const r of data!) ids[r.title.endsWith('Alpha') ? 'a' : r.title.endsWith('Beta') ? 'b' : 'c'] = r.id
    // Beta: 2 likes, Alpha: 1, Gamma: 0
    const { error: likeErr } = await admin.from('likes').insert([
      { user_id: fan1, artwork_id: ids.b },
      { user_id: fan2, artwork_id: ids.b },
      { user_id: fan1, artwork_id: ids.a },
    ])
    if (likeErr) throw likeErr
  })

  afterAll(async () => {
    // Deleting the users cascades to profiles, artworks and likes.
    for (const id of userIds) await admin.auth.admin.deleteUser(id)
  })

  const titles = (r: { items: { title: string }[] }) => r.items.map((i) => i.title.replace(`${tag} `, ''))

  it('medium filter returns only that medium', async () => {
    const r = await getGalleryPage({ ...base, q: tag, medium: 'photography' })
    expect(titles(r).sort()).toEqual(['Alpha', 'Beta'])
    expect(r.total).toBe(2)
    expect(r.items.every((i) => i.medium === 'photography')).toBe(true)
  })

  it('styles filter requires all selected styles', async () => {
    const both = await getGalleryPage({ ...base, q: tag, styles: ['dark', 'pop'] })
    expect(titles(both).sort()).toEqual(['Alpha', 'Gamma'])
    const one = await getGalleryPage({ ...base, q: tag, styles: ['dark'] })
    expect(one.total).toBe(3)
    const bothPhoto = await getGalleryPage({ ...base, q: tag, styles: ['dark', 'pop'], medium: 'photography' })
    expect(titles(bothPhoto)).toEqual(['Alpha'])
  })

  it('q matches title and artist display name, case-insensitively', async () => {
    const byArtist = await getGalleryPage({ ...base, q: artistName.toUpperCase() })
    expect(titles(byArtist).sort()).toEqual(['Alpha', 'Beta', 'Gamma'])
    const byTitle = await getGalleryPage({ ...base, q: `${tag} beta` })
    expect(titles(byTitle)).toEqual(['Beta'])
  })

  it('q with PostgREST syntax characters is treated literally and does not throw', async () => {
    for (const q of ['a,b(c)%', '%', '_', 'x"y\\z', 'a.eq.b,title.ilike.%']) {
      const r = await getGalleryPage({ ...base, q })
      expect(r.items.every((i) => !i.title.startsWith(tag))).toBe(true)
    }
    // ...and a title that really contains those characters is found by them.
    const weird = `a,b(c)% ${tag}`
    const artist = (await admin.from('artworks').select('artist_id').eq('id', ids.a).single()).data!.artist_id
    const { data, error } = await admin.from('artworks').insert(row(artist, weird, {})).select('id').single()
    if (error) throw error
    try {
      const r = await getGalleryPage({ ...base, q: 'a,b(c)%' })
      expect(r.items.map((i) => i.title)).toEqual([weird])
    } finally {
      await admin.from('artworks').delete().eq('id', data!.id)
    }
  })

  it('sorts newest first by default and most liked by like_count', async () => {
    const newest = await getGalleryPage({ ...base, q: tag })
    expect(titles(newest)).toEqual(['Gamma', 'Beta', 'Alpha'])
    const liked = await getGalleryPage({ ...base, q: tag, sort: 'most_liked' })
    expect(titles(liked)).toEqual(['Beta', 'Alpha', 'Gamma'])
    expect(liked.items.map((i) => i.likeCount)).toEqual([2, 1, 0])
  })

  it('paginates by galleryPageSize and reports total and pageCount', async () => {
    const artist = (await admin.from('artworks').select('artist_id').eq('id', ids.a).single()).data!.artist_id
    const filler = Array.from({ length: siteConfig.galleryPageSize - 2 }, (_, i) =>
      row(artist, `${tag} Filler ${i}`, { created_at: new Date(Date.now() - 100_000 - i * 1000).toISOString() }),
    )
    const { error } = await admin.from('artworks').insert(filler)
    if (error) throw error
    const total = siteConfig.galleryPageSize + 1
    const p1 = await getGalleryPage({ ...base, q: tag })
    expect(p1.items).toHaveLength(siteConfig.galleryPageSize)
    expect(p1.total).toBe(total)
    expect(p1.pageCount).toBe(2)
    const p2 = await getGalleryPage({ ...base, q: tag, page: 2 })
    expect(p2.items).toHaveLength(1)
    const p9 = await getGalleryPage({ ...base, q: tag, page: 9 })
    expect(p9.items).toEqual([])
    expect(p9.total).toBe(total)
  })

  it('no matches gives an empty result', async () => {
    expect(await getGalleryPage({ ...base, q: `${tag}-nothing` })).toEqual({ items: [], total: 0, pageCount: 0 })
  })
})
