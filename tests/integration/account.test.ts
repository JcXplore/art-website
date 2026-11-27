// @vitest-environment node
import { existsSync } from 'node:fs'
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import sharp from 'sharp'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'
import { siteConfig } from '@/lib/config'

// Next's loadEnvConfig skips .env.local when NODE_ENV=test, so load it directly.
if (existsSync('.env.local')) process.loadEnvFile('.env.local')

vi.mock('server-only', () => ({}))
type TestUser = { id: string; email: string; handle: string; displayName: string }
let currentUser: TestUser | null = null
let userClient: SupabaseClient<Database>
vi.mock('@/lib/supabase/server', () => ({
  getCurrentUser: async () => currentUser,
  createServerSupabase: async () => userClient,
}))

const { createUploadTarget, finalizeArtwork } = await import('@/lib/upload/actions')
const { deleteArtwork, updateArtwork, updateProfile } = await import('@/lib/account/actions')
const { getArtistByHandle, getArtistArtworks, getArtists, getLikedArtworks } = await import('@/lib/data/artists')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const opts = { auth: { persistSession: false, autoRefreshToken: false } }
const password = 'integration-pass-1'
const fields = {
  title: 'Account study',
  description: 'Made by the account test',
  medium: 'illustration',
  styles: ['minimal'],
  status: 'for_sale',
  price: 40,
  watermark: 'none',
}

const jpeg = (w: number, h: number, background = '#a07050') =>
  sharp({ create: { width: w, height: h, channels: 3, background } }).jpeg().toBuffer()

describe.skipIf(!process.env.SUPABASE_LOCAL)('account area (local Supabase)', () => {
  let admin: SupabaseClient<Database>
  let a: TestUser
  let b: TestUser
  const clients = new Map<string, SupabaseClient<Database>>()

  async function makeUser(tag: string): Promise<TestUser> {
    const handle = `ac_${tag}_${Date.now().toString(36)}`.slice(0, 30)
    const email = `${handle}@example.test`
    const displayName = `Account ${tag}`
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { handle, display_name: displayName },
    })
    if (error) throw error
    const client = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, opts)
    const { error: signInErr } = await client.auth.signInWithPassword({ email, password })
    if (signInErr) throw signInErr
    clients.set(data.user.id, client)
    return { id: data.user.id, email, handle, displayName }
  }

  function actAs(u: TestUser | null) {
    currentUser = u
    if (u) userClient = clients.get(u.id)!
  }

  async function used(userId: string) {
    const { data, error } = await admin.rpc('artist_storage_used', { p_user: userId })
    if (error) throw error
    return Number(data)
  }

  async function exists(bucket: 'originals' | 'previews', path: string) {
    const slash = path.lastIndexOf('/')
    const { data, error } = await admin.storage.from(bucket).list(path.slice(0, slash), { search: path.slice(slash + 1) })
    if (error) throw error
    return data.some((o) => o.name === path.slice(slash + 1))
  }

  async function upload(u: TestUser, f: unknown = fields): Promise<string> {
    actAs(u)
    const body = await jpeg(1600, 1200)
    const target = await createUploadTarget({ type: 'image/jpeg', size: body.length })
    if (!target.ok) throw new Error(`target failed: ${target.error}`)
    const anon = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, opts)
    const { error } = await anon.storage
      .from('originals')
      .uploadToSignedUrl(target.path, target.token, body, { contentType: 'image/jpeg' })
    if (error) throw error
    const result = await finalizeArtwork({ artworkId: target.artworkId, path: target.path, fields: f })
    if (!result.ok) throw new Error(`finalize failed: ${result.error}`)
    return result.id
  }

  async function wipe(u: TestUser) {
    for (const bucket of ['originals', 'previews'] as const) {
      const { data } = await admin.storage.from(bucket).list(u.id, { limit: 1000 })
      if (data?.length) await admin.storage.from(bucket).remove(data.map((o) => `${u.id}/${o.name}`))
    }
    await admin.auth.admin.deleteUser(u.id)
  }

  beforeAll(async () => {
    admin = createClient<Database>(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts)
    a = await makeUser('a')
    b = await makeUser('b')
  })

  const extra: TestUser[] = []
  afterAll(async () => {
    for (const u of [a, b, ...extra]) if (u) await wipe(u)
  })

  describe('deleteArtwork', () => {
    it('removes the row and its three storage objects; artist_storage_used drops by stored_bytes', async () => {
      const id = await upload(a)
      const { data: row } = await admin
        .from('artworks')
        .select('original_path, preview_path, thumb_path, stored_bytes')
        .eq('id', id)
        .single()
      expect(await exists('originals', row!.original_path)).toBe(true)
      expect(await exists('previews', row!.preview_path)).toBe(true)
      expect(await exists('previews', row!.thumb_path)).toBe(true)
      const before = await used(a.id)

      actAs(a)
      expect(await deleteArtwork(id)).toEqual({ ok: true })

      const { data: gone } = await admin.from('artworks').select('id').eq('id', id).maybeSingle()
      expect(gone).toBeNull()
      expect(await exists('originals', row!.original_path)).toBe(false)
      expect(await exists('previews', row!.preview_path)).toBe(false)
      expect(await exists('previews', row!.thumb_path)).toBe(false)
      expect(before - (await used(a.id))).toBe(Number(row!.stored_bytes))
    })

    it("refuses to delete another artist's artwork (auth) and leaves it intact", async () => {
      const id = await upload(a)
      actAs(b)
      expect(await deleteArtwork(id)).toEqual({ ok: false, error: 'auth' })
      const { data: still } = await admin.from('artworks').select('original_path').eq('id', id).single()
      expect(still).not.toBeNull()
      expect(await exists('originals', still!.original_path)).toBe(true)
    })

    it('returns auth when signed out and not_found for unknown or malformed ids', async () => {
      actAs(null)
      expect(await deleteArtwork('00000000-0000-4000-8000-000000000000')).toEqual({ ok: false, error: 'auth' })
      actAs(a)
      expect(await deleteArtwork('00000000-0000-4000-8000-000000000000')).toEqual({ ok: false, error: 'not_found' })
      expect(await deleteArtwork('not-a-uuid')).toEqual({ ok: false, error: 'not_found' })
    })
  })

  describe('updateArtwork', () => {
    it('switching to not_for_sale clears the price', async () => {
      const id = await upload(a)
      actAs(a)
      const result = await updateArtwork(id, { ...fields, title: 'Renamed', status: 'not_for_sale', price: 40 })
      expect(result).toEqual({ ok: true })
      const { data } = await admin.from('artworks').select('title, status, price').eq('id', id).single()
      expect(data).toEqual({ title: 'Renamed', status: 'not_for_sale', price: null })
    })

    it('returns field errors for invalid fields and leaves the row unchanged', async () => {
      const id = await upload(a)
      actAs(a)
      const result = await updateArtwork(id, { ...fields, title: '', status: 'for_sale', price: '' })
      expect(result).toMatchObject({ ok: false, error: 'invalid_fields' })
      if (!result.ok && result.error === 'invalid_fields') {
        expect(Object.keys(result.fieldErrors)).toEqual(expect.arrayContaining(['title', 'price']))
      }
      const { data } = await admin.from('artworks').select('title').eq('id', id).single()
      expect(data!.title).toBe(fields.title)
    })

    it("cannot edit another artist's artwork", async () => {
      const id = await upload(a)
      actAs(b)
      expect(await updateArtwork(id, { ...fields, title: 'Hijacked' })).toEqual({ ok: false, error: 'auth' })
      const { data } = await admin.from('artworks').select('title').eq('id', id).single()
      expect(data!.title).toBe(fields.title)
    })
  })

  describe('updateProfile', () => {
    function form(values: Record<string, string>, links: [string, string][] = [], avatar?: Blob) {
      const fd = new FormData()
      for (const [k, v] of Object.entries(values)) fd.set(k, v)
      for (const [label, link] of links) {
        fd.append('linkLabel', label)
        fd.append('linkUrl', link)
      }
      if (avatar) fd.set('avatar', avatar, 'avatar.png')
      return fd
    }

    it('saves name, bio and links, and they show on the public profile', async () => {
      actAs(b)
      const result = await updateProfile(
        form({ displayName: 'Bea Painter', bio: 'Paints at night.' }, [['Shop', 'https://shop.example.com']]),
      )
      expect(result).toEqual({ ok: true })
      const artist = await getArtistByHandle(b.handle)
      expect(artist).toMatchObject({
        id: b.id,
        displayName: 'Bea Painter',
        bio: 'Paints at night.',
        links: [{ label: 'Shop', url: 'https://shop.example.com' }],
        avatarUrl: null,
      })
    })

    it('rejects http links with a field error', async () => {
      actAs(b)
      const result = await updateProfile(form({ displayName: 'Bea', bio: '' }, [['Old', 'http://old.example.com']]))
      expect(result).toMatchObject({ ok: false, error: 'invalid', fieldErrors: { 'links.0.url': expect.any(String) } })
    })

    it('resizes a PNG avatar to a 400px square JPEG in previews/{userId}/avatar.jpg', async () => {
      actAs(b)
      const png = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#5070a0' } }).png().toBuffer()
      const result = await updateProfile(form({ displayName: 'Bea', bio: '' }, [], new Blob([new Uint8Array(png)], { type: 'image/png' })))
      expect(result).toEqual({ ok: true })
      const { data: blob } = await admin.storage.from('previews').download(`${b.id}/avatar.jpg`)
      const meta = await sharp(Buffer.from(await blob!.arrayBuffer())).metadata()
      expect(meta).toMatchObject({ format: 'jpeg', width: 400, height: 400 })
      const artist = await getArtistByHandle(b.handle)
      expect(artist!.avatarUrl).toMatch(new RegExp(`/storage/v1/object/public/previews/${b.id}/avatar\\.jpg\\?v=\\d+$`))
    })

    it('rejects an avatar that is not really a JPG/PNG, whatever its MIME type says', async () => {
      actAs(b)
      const gif = await sharp({ create: { width: 50, height: 50, channels: 3, background: '#000' } }).gif().toBuffer()
      const result = await updateProfile(form({ displayName: 'Bea', bio: '' }, [], new Blob([new Uint8Array(gif)], { type: 'image/png' })))
      expect(result).toEqual({ ok: false, error: 'avatar_type' })
    })

    it('rejects an avatar over 50 megapixels without decoding it', async () => {
      actAs(b)
      const bomb = await sharp({ create: { width: 8000, height: 8000, channels: 3, background: '#000' } })
        .png({ compressionLevel: 9 })
        .toBuffer()
      expect(bomb.length).toBeLessThan(2 * 1024 * 1024)
      const result = await updateProfile(form({ displayName: 'Bea', bio: '' }, [], new Blob([new Uint8Array(bomb)], { type: 'image/png' })))
      expect(result).toEqual({ ok: false, error: 'avatar_dimensions' })
    }, 30_000)

    it('rejects an avatar over 2 MB', async () => {
      actAs(b)
      const big = new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: 'image/jpeg' })
      expect(await updateProfile(form({ displayName: 'Bea', bio: '' }, [], big))).toEqual({ ok: false, error: 'avatar_too_large' })
    })

    it('returns auth when signed out', async () => {
      actAs(null)
      expect(await updateProfile(form({ displayName: 'Nobody', bio: '' }))).toEqual({ ok: false, error: 'auth' })
    })
  })

  describe('artist data', () => {
    it('getArtistArtworks lists an artist’s works, newest first', async () => {
      const id = await upload(a, { ...fields, title: 'Newest of A' })
      const { items, pageCount } = await getArtistArtworks(a.id, 1)
      expect(items[0]).toMatchObject({ id, title: 'Newest of A', artistId: a.id })
      expect(items.every((w) => w.artistId === a.id)).toBe(true)
      expect(pageCount).toBe(1)
    })

    it('getArtistArtworks pages by the gallery page size', async () => {
      const size = siteConfig.galleryPageSize
      const p = await makeUser('pager')
      extra.push(p)
      const rows = Array.from({ length: size + 1 }, (_, i) => {
        const id = crypto.randomUUID()
        return {
          id,
          artist_id: p.id,
          title: `Paged ${i}`,
          medium: 'other' as const,
          status: 'not_for_sale' as const,
          original_path: `${p.id}/${id}.jpg`,
          preview_path: `${p.id}/${id}-preview.jpg`,
          thumb_path: `${p.id}/${id}-thumb.jpg`,
          stored_bytes: 1,
          created_at: new Date(Date.now() - i * 1000).toISOString(),
        }
      })
      const { error } = await admin.from('artworks').insert(rows)
      if (error) throw error

      const first = await getArtistArtworks(p.id, 1)
      expect(first.pageCount).toBe(2)
      expect(first.items).toHaveLength(size)
      expect(first.items[0].title).toBe('Paged 0')
      const second = await getArtistArtworks(p.id, 2)
      expect(second).toMatchObject({ pageCount: 2, items: [{ title: `Paged ${size}` }] })
      expect(await getArtistArtworks(p.id, 9)).toEqual({ items: [], pageCount: 2 })
    })

    it('getArtists lists only artists with work, with counts', async () => {
      const { items, pageCount } = await getArtists(1)
      expect(pageCount).toBeGreaterThanOrEqual(1)
      expect(items.every((i) => i.artworkCount > 0)).toBe(true)
      const mine = items.find((i) => i.id === a.id)
      expect(mine?.artworkCount).toBe((await getArtistArtworks(a.id, 1)).items.length)
      // b has no artworks: not in the directory, but still has a profile page.
      expect(items.some((i) => i.id === b.id)).toBe(false)
      expect(await getArtistByHandle(b.handle)).not.toBeNull()
      expect(await getArtistByHandle('no_such_handle_zz')).toBeNull()
    })

    it('getLikedArtworks returns the user’s liked works, most recently liked first', async () => {
      const first = await upload(a, { ...fields, title: 'Liked first' })
      const second = await upload(a, { ...fields, title: 'Liked second' })
      const { error: likeErr } = await admin.from('likes').insert([
        { user_id: b.id, artwork_id: first, created_at: new Date(Date.now() - 60_000).toISOString() },
        { user_id: b.id, artwork_id: second, created_at: new Date().toISOString() },
      ])
      expect(likeErr).toBeNull()
      actAs(b)
      expect((await getLikedArtworks(b.id)).map((c) => c.id)).toEqual([second, first])
    })
  })
})
