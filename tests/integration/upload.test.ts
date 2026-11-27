// @vitest-environment node
import { existsSync } from 'node:fs'
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import sharp from 'sharp'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'

// Next's loadEnvConfig skips .env.local when NODE_ENV=test, so load it directly.
if (existsSync('.env.local')) process.loadEnvFile('.env.local')

vi.mock('server-only', () => ({}))
type TestUser = { id: string; email: string; handle: string; displayName: string }
let currentUser: TestUser | null = null
vi.mock('@/lib/supabase/server', () => ({
  getCurrentUser: async () => currentUser,
}))

const { createUploadTarget, finalizeArtwork } = await import('@/lib/upload/actions')
const { cleanupAbandonedOriginals } = await import('@/lib/upload/cleanup')

const MB = 1024 * 1024
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const fields = {
  title: 'Integration study',
  description: 'Made by the upload test',
  medium: 'digital_painting',
  styles: ['abstract'],
  status: 'for_sale',
  price: 25,
  watermark: 'corner',
}

const jpeg = (w: number, h: number) =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#a07050' } }).jpeg().toBuffer()
const png = (w: number, h: number) =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#5070a0' } }).png().toBuffer()

describe.skipIf(!process.env.SUPABASE_LOCAL)('upload flow (local Supabase)', () => {
  let admin: SupabaseClient<Database>
  let anon: SupabaseClient<Database>
  const users: TestUser[] = []

  async function makeUser(tag: string): Promise<TestUser> {
    const handle = `it_${tag}_${Date.now().toString(36)}`.slice(0, 30)
    const email = `${handle}@example.test`
    const displayName = `Test ${tag}`
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: 'integration-pass-1',
      email_confirm: true,
      user_metadata: { handle, display_name: displayName },
    })
    if (error) throw error
    const u = { id: data.user.id, email, handle, displayName }
    users.push(u)
    return u
  }

  async function listNames(bucket: 'originals' | 'previews', userId: string) {
    const { data, error } = await admin.storage.from(bucket).list(userId, { limit: 1000 })
    if (error) throw error
    return data.map((o) => o.name)
  }

  /** What the browser does: upload straight to storage with the signed token. */
  async function browserUpload(path: string, token: string, body: Buffer, contentType: string) {
    const { error } = await anon.storage.from('originals').uploadToSignedUrl(path, token, body, { contentType })
    if (error) throw error
  }

  async function uploadAndFinalize(body: Buffer, type: 'image/jpeg' | 'image/png', f: unknown = fields) {
    const target = await createUploadTarget({ type, size: body.length })
    if (!target.ok) throw new Error(`target failed: ${target.error}`)
    await browserUpload(target.path, target.token, body, type)
    const result = await finalizeArtwork({ artworkId: target.artworkId, path: target.path, fields: f })
    return { target, result }
  }

  beforeAll(() => {
    admin = createClient<Database>(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    anon = createClient<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  })

  afterAll(async () => {
    for (const u of users) {
      for (const bucket of ['originals', 'previews'] as const) {
        const names = await listNames(bucket, u.id)
        if (names.length) await admin.storage.from(bucket).remove(names.map((n) => `${u.id}/${n}`))
      }
      await admin.auth.admin.deleteUser(u.id)
    }
  })

  it('happy path: creates the row and two preview objects; original is not public', async () => {
    currentUser = await makeUser('happy')
    const body = await jpeg(2000, 1500)
    const { target, result } = await uploadAndFinalize(body, 'image/jpeg')
    expect(result).toEqual({ ok: true, id: target.artworkId })
    expect(target.path).toBe(`${currentUser.id}/${target.artworkId}.jpg`)

    const { data: row } = await admin.from('artworks').select('*').eq('id', target.artworkId).single()
    expect(row).toMatchObject({
      artist_id: currentUser.id,
      title: 'Integration study',
      status: 'for_sale',
      price: 25,
      currency: 'USD',
      watermark: 'corner',
      width: 2000,
      height: 1500,
      original_path: target.path,
      preview_path: `${currentUser.id}/${target.artworkId}-preview.jpg`,
      thumb_path: `${currentUser.id}/${target.artworkId}-thumb.jpg`,
    })

    const previews = await listNames('previews', currentUser.id)
    expect(previews.sort()).toEqual([`${target.artworkId}-preview.jpg`, `${target.artworkId}-thumb.jpg`])
    const { data: used } = await admin.rpc('artist_storage_used', { p_user: currentUser.id })
    expect(row!.stored_bytes).toBe(used)
    expect(row!.stored_bytes).toBeGreaterThan(body.length)

    const originalUrl = admin.storage.from('originals').getPublicUrl(target.path).data.publicUrl
    const res = await fetch(originalUrl)
    expect([400, 404]).toContain(res.status)
    const previewRes = await fetch(admin.storage.from('previews').getPublicUrl(row!.preview_path).data.publicUrl)
    expect(previewRes.status).toBe(200)
  })

  it('text file uploaded as .png → not_image and the original is deleted', async () => {
    currentUser = await makeUser('text')
    const { result } = await uploadAndFinalize(Buffer.from('definitely not an image\n'.repeat(50)), 'image/png')
    expect(result).toMatchObject({ ok: false, error: 'not_image' })
    expect(await listNames('originals', currentUser.id)).toEqual([])
    expect(await listNames('previews', currentUser.id)).toEqual([])
  })

  it('truncated JPEG → not_image and the original is deleted', async () => {
    currentUser = await makeUser('trunc')
    const full = await jpeg(2000, 1500)
    const { result } = await uploadAndFinalize(full.subarray(0, Math.floor(full.length / 3)), 'image/jpeg')
    expect(result).toMatchObject({ ok: false, error: 'not_image' })
    expect(await listNames('originals', currentUser.id)).toEqual([])
    expect(await listNames('previews', currentUser.id)).toEqual([])
  })

  it('1000×800 real PNG (client check bypassed) → too_small and the original is deleted', async () => {
    currentUser = await makeUser('small')
    const { result } = await uploadAndFinalize(await png(1000, 800), 'image/png')
    expect(result).toMatchObject({ ok: false, error: 'too_small' })
    expect(await listNames('originals', currentUser.id)).toEqual([])
  })

  it('64 MP PNG (decompression bomb) → too_large and the original is deleted', async () => {
    currentUser = await makeUser('bomb')
    const bomb = await sharp({ create: { width: 8000, height: 8000, channels: 3, background: '#5070a0' } })
      .png({ compressionLevel: 9 })
      .toBuffer()
    const { result } = await uploadAndFinalize(bomb, 'image/png')
    expect(result).toEqual({ ok: false, error: 'too_large' })
    expect(await listNames('originals', currentUser.id)).toEqual([])
    expect(await listNames('previews', currentUser.id)).toEqual([])
  }, 30_000)

  it('invalid fields → invalid_fields with field errors, and the original is deleted', async () => {
    currentUser = await makeUser('fields')
    const { result } = await uploadAndFinalize(await jpeg(1600, 1200), 'image/jpeg', { ...fields, price: undefined })
    expect(result).toMatchObject({ ok: false, error: 'invalid_fields', fieldErrors: { price: expect.any(String) } })
    expect(await listNames('originals', currentUser.id)).toEqual([])
  })

  it("finalizing a path in another user's folder → auth, and their file is untouched", async () => {
    const victim = await makeUser('victim')
    currentUser = victim
    const vTarget = await createUploadTarget({ type: 'image/jpeg', size: 1000 })
    if (!vTarget.ok) throw new Error('target failed')
    await browserUpload(vTarget.path, vTarget.token, await jpeg(1600, 1200), 'image/jpeg')

    currentUser = await makeUser('attacker')
    const r = await finalizeArtwork({ artworkId: vTarget.artworkId, path: vTarget.path, fields })
    expect(r).toEqual({ ok: false, error: 'auth' })
    // Own folder but a path that doesn't match the artwork id is refused too.
    const own = await finalizeArtwork({
      artworkId: vTarget.artworkId,
      path: `${currentUser.id}/../${vTarget.path}`,
      fields,
    })
    expect(own).toEqual({ ok: false, error: 'auth' })
    // A non-UUID artwork id is refused cleanly, not thrown.
    expect(await finalizeArtwork({ artworkId: '(', path: `${currentUser.id}/(.jpg`, fields })).toEqual({
      ok: false,
      error: 'auth',
    })
    expect(await listNames('originals', victim.id)).toEqual([`${vTarget.artworkId}.jpg`])
  })

  it('signed-out callers get auth from both actions', async () => {
    currentUser = null
    expect(await createUploadTarget({ type: 'image/jpeg', size: 1000 })).toEqual({ ok: false, error: 'auth' })
    expect(
      await finalizeArtwork({ artworkId: crypto.randomUUID(), path: 'x/y.jpg', fields }),
    ).toEqual({ ok: false, error: 'auth' })
  })

  it('rejects bad file meta before issuing an upload target', async () => {
    currentUser = await makeUser('meta')
    expect(await createUploadTarget({ type: 'image/webp', size: 1000 })).toEqual({ ok: false, error: 'unsupported_type' })
    expect(await createUploadTarget({ type: 'image/png', size: 10 * MB + 1 })).toEqual({ ok: false, error: 'too_large' })
  })

  it('user at 149 MB used → createUploadTarget returns quota; finalize re-checks after upload', async () => {
    currentUser = await makeUser('quota')
    // Issued while there is still room...
    const early = await createUploadTarget({ type: 'image/jpeg', size: 200_000 })
    expect(early.ok).toBe(true)
    if (!early.ok) return

    const filler = Buffer.alloc(10 * MB - 1024)
    const fill = async (name: string, body: Buffer) => {
      const { error } = await admin.storage
        .from('originals')
        .upload(`${currentUser!.id}/${name}`, body, { contentType: 'image/png' })
      if (error) throw error
    }
    let total = 0
    for (let i = 0; total + filler.length <= 149 * MB; i++) {
      await fill(`filler-${i}.png`, filler)
      total += filler.length
    }
    await fill('filler-last.png', Buffer.alloc(149 * MB - total))
    const { data: used } = await admin.rpc('artist_storage_used', { p_user: currentUser.id })
    expect(used).toBe(149 * MB)

    expect(await createUploadTarget({ type: 'image/jpeg', size: 1 * MB })).toEqual({ ok: false, error: 'quota' })

    // ...but the space is gone by the time it is finalized.
    await fill('filler-top.png', Buffer.alloc(MB - 5_000))
    await browserUpload(early.path, early.token, await jpeg(2000, 1500), 'image/jpeg')
    const r = await finalizeArtwork({ artworkId: early.artworkId, path: early.path, fields })
    expect(r).toEqual({ ok: false, error: 'quota' })
    const left = await listNames('originals', currentUser.id)
    expect(left).not.toContain(`${early.artworkId}.jpg`)
    expect(await listNames('previews', currentUser.id)).toEqual([])
  }, 60_000)

  describe('pending upload reservations', () => {
    const reservations = async (userId: string) => {
      const { data, error } = await admin.from('pending_uploads').select('id, bytes, expires_at').eq('user_id', userId)
      if (error) throw error
      return data
    }

    it('a third concurrent createUploadTarget for the same user is rejected', async () => {
      currentUser = await makeUser('pend_three')
      const results = await Promise.all(
        [1, 2, 3].map(() => createUploadTarget({ type: 'image/jpeg', size: 1000 })),
      )
      expect(results.filter((r) => r.ok)).toHaveLength(2)
      expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: 'too_many_pending' }])
      expect(await reservations(currentUser.id)).toHaveLength(2)
    })

    it('reserved bytes count toward the quota', async () => {
      currentUser = await makeUser('pend_quota')
      const filler = Buffer.alloc(10 * MB - 1024)
      let total = 0
      for (let i = 0; total + filler.length <= 140 * MB; i++) {
        const { error } = await admin.storage
          .from('originals')
          .upload(`${currentUser.id}/filler-${i}.png`, filler, { contentType: 'image/png' })
        if (error) throw error
        total += filler.length
      }
      const { error } = await admin.storage
        .from('originals')
        .upload(`${currentUser.id}/filler-last.png`, Buffer.alloc(140 * MB - total), { contentType: 'image/png' })
      if (error) throw error

      // 140 MB used: a 6 MB upload fits on its own (6 × 1.25 = 7.5 MB < 10 MB left)...
      const first = await createUploadTarget({ type: 'image/jpeg', size: 6 * MB })
      expect(first.ok).toBe(true)
      expect(await reservations(currentUser.id)).toMatchObject([{ bytes: 6 * MB }])
      // ...but not next to an outstanding 6 MB reservation.
      expect(await createUploadTarget({ type: 'image/jpeg', size: 6 * MB })).toEqual({ ok: false, error: 'quota' })
    }, 60_000)

    it('finalize removes the reservation, on success and on failure', async () => {
      currentUser = await makeUser('pend_final')
      const { result } = await uploadAndFinalize(await jpeg(1600, 1200), 'image/jpeg')
      expect(result.ok).toBe(true)
      expect(await reservations(currentUser.id)).toEqual([])

      const { result: bad } = await uploadAndFinalize(Buffer.from('not an image'.repeat(20)), 'image/png')
      expect(bad).toMatchObject({ ok: false, error: 'not_image' })
      expect(await reservations(currentUser.id)).toEqual([])
    })

    it("an expired reservation of user A is swept when user B calls createUploadTarget", async () => {
      const a = await makeUser('pend_sweep_a')
      currentUser = a
      const t = await createUploadTarget({ type: 'image/jpeg', size: 20_000 })
      if (!t.ok) throw new Error('target failed')
      await browserUpload(t.path, t.token, await jpeg(1600, 1200), 'image/jpeg')
      const { error } = await admin
        .from('pending_uploads')
        .update({ expires_at: new Date(Date.now() - 60_000).toISOString() })
        .eq('id', t.artworkId)
      if (error) throw error

      currentUser = await makeUser('pend_sweep_b')
      expect((await createUploadTarget({ type: 'image/jpeg', size: 1000 })).ok).toBe(true)
      expect(await listNames('originals', a.id)).not.toContain(`${t.artworkId}.jpg`)
      expect(await reservations(a.id)).toEqual([])
    })
  })

  describe('cleanupAbandonedOriginals (R9)', () => {
    const HOUR = 3600 * 1000
    const later = (ms: number) => new Date(Date.now() + ms)

    async function orphan(user: TestUser) {
      currentUser = user
      const t = await createUploadTarget({ type: 'image/jpeg', size: 20_000 })
      if (!t.ok) throw new Error('target failed')
      await browserUpload(t.path, t.token, await jpeg(1600, 1200), 'image/jpeg')
      return t
    }
    const used = async (id: string) =>
      Number((await admin.rpc('artist_storage_used', { p_user: id })).data)

    it('removes an orphan original older than 1 hour, and quota drops', async () => {
      const user = await makeUser('orph_old')
      const t = await orphan(user)
      const before = await used(user.id)
      expect(before).toBeGreaterThan(0)
      expect(await cleanupAbandonedOriginals(user.id, later(HOUR + 60_000))).toBe(1)
      expect(await listNames('originals', user.id)).not.toContain(`${t.artworkId}.jpg`)
      expect(await used(user.id)).toBe(0)
    })

    it('keeps an orphan original younger than 1 hour', async () => {
      const user = await makeUser('orph_new')
      const t = await orphan(user)
      expect(await cleanupAbandonedOriginals(user.id, later(HOUR - 60_000))).toBe(0)
      expect(await listNames('originals', user.id)).toEqual([`${t.artworkId}.jpg`])
    })

    it('never removes an original that belongs to an artwork', async () => {
      currentUser = await makeUser('orph_kept')
      const { target, result } = await uploadAndFinalize(await jpeg(1600, 1200), 'image/jpeg')
      expect(result.ok).toBe(true)
      expect(await cleanupAbandonedOriginals(currentUser.id, later(48 * HOUR))).toBe(0)
      expect(await listNames('originals', currentUser.id)).toEqual([`${target.artworkId}.jpg`])
    })

    it('copes with a large catalogue: 150 old finalized originals + 1 orphan', async () => {
      const user = await makeUser('orph_many')
      const tiny = Buffer.from('x')
      const ids = Array.from({ length: 150 }, () => crypto.randomUUID())
      for (let i = 0; i < ids.length; i += 25) {
        await Promise.all(
          ids.slice(i, i + 25).map(async (id) => {
            const { error } = await admin.storage
              .from('originals')
              .upload(`${user.id}/${id}.jpg`, tiny, { contentType: 'image/jpeg' })
            if (error) throw error
          }),
        )
      }
      const { error } = await admin.from('artworks').insert(
        ids.map((id) => ({
          id,
          artist_id: user.id,
          title: 'Catalogue piece',
          medium: 'other' as const,
          status: 'not_for_sale' as const,
          original_path: `${user.id}/${id}.jpg`,
          preview_path: `${user.id}/${id}-preview.jpg`,
          thumb_path: `${user.id}/${id}-thumb.jpg`,
          stored_bytes: 1,
        })),
      )
      if (error) throw error
      const t = await orphan(user)

      expect(await cleanupAbandonedOriginals(user.id, later(2 * HOUR))).toBe(1)
      const left = await listNames('originals', user.id)
      expect(left).toHaveLength(150)
      expect(left).not.toContain(`${t.artworkId}.jpg`)

      vi.useFakeTimers({ toFake: ['Date'], now: later(2 * HOUR) })
      try {
        currentUser = user
        expect((await createUploadTarget({ type: 'image/jpeg', size: 1000 })).ok).toBe(true)
      } finally {
        vi.useRealTimers()
      }
    }, 60_000)

    it('createUploadTarget sweeps old orphans before checking quota', async () => {
      const user = await makeUser('orph_sweep')
      await orphan(user)
      vi.useFakeTimers({ toFake: ['Date'], now: later(2 * HOUR) })
      try {
        currentUser = user
        expect((await createUploadTarget({ type: 'image/jpeg', size: 1000 })).ok).toBe(true)
      } finally {
        vi.useRealTimers()
      }
      expect(await listNames('originals', user.id)).toEqual([])
    })
  })
})
