'use server'

import { randomUUID } from 'node:crypto'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { getCurrentUser } from '@/lib/supabase/server'
import { InvalidImageError, renderDerivatives, type InvalidImageCode } from '@/lib/images/preview'
import { artworkFieldsSchema, fieldErrorsOf, validateFileMeta } from './validate'
import { quotaCheck, STORED_SIZE_FACTOR } from './quota'
import { derivativePaths, saveArtwork } from './store'
import { cleanupAbandonedOriginals, RESERVATION_TTL_SECONDS, sweepExpiredUploads } from './cleanup'
import { siteConfig } from '@/lib/config'

export type UploadTargetResult =
  | { ok: true; artworkId: string; path: string; token: string }
  | { ok: false; error: 'auth' | 'unsupported_type' | 'too_large' | 'quota' | 'too_many_pending' }

export type FinalizeResult =
  | { ok: true; id: string }
  | {
      ok: false
      error: 'auth' | 'invalid_fields' | 'quota' | InvalidImageCode
      fieldErrors?: Record<string, string>
    }

/** Uploads a user may have in flight (URL issued, not yet finalized). */
const MAX_PENDING_UPLOADS = 2

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

type Admin = ReturnType<typeof createAdminSupabase>

async function storageUsed(admin: Admin, userId: string): Promise<number> {
  const { data, error } = await admin.rpc('artist_storage_used', { p_user: userId })
  if (error) throw new Error(`artist_storage_used failed: ${error.message}`)
  return Number(data)
}

/**
 * Step 1 of an upload: checks the file meta and the artist's quota, then
 * returns a signed URL token so the browser can send the original straight to
 * the private `originals` bucket (authenticated users can't write there).
 * Each issued URL reserves its declared size until it is finalized or
 * expires, and a user can have at most two in flight, so parallel calls
 * can't claim the same free space.
 */
export async function createUploadTarget(meta: { type: string; size: number }): Promise<UploadTargetResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'auth' }
  const type = String(meta?.type)
  const size = Number(meta?.size)
  const valid = validateFileMeta({ type, size })
  if (!valid.ok) return valid

  // Best effort: abandoned uploads of any user are swept here, not only when
  // that user comes back. A failure must not block this upload.
  try {
    await sweepExpiredUploads()
  } catch (e) {
    console.error('upload sweep failed', e instanceof Error ? e.message : e)
  }
  // R9: uploads that were never finalized stop counting after an hour.
  await cleanupAbandonedOriginals(user.id)

  const admin = createAdminSupabase()
  const artworkId = randomUUID()
  const path = `${user.id}/${artworkId}.${type === 'image/png' ? 'png' : 'jpg'}`
  // Atomic per user: drops expired reservations, enforces the in-flight cap and
  // checks quotaCheck(used + reserved × factor, size) before reserving.
  const { data: reserved, error: reserveError } = await admin.rpc('reserve_upload', {
    p_user: user.id,
    p_id: artworkId,
    p_path: path,
    p_bytes: size,
    p_ttl_seconds: RESERVATION_TTL_SECONDS,
    p_limit_bytes: siteConfig.artistStorageLimitBytes,
    p_factor: STORED_SIZE_FACTOR,
    p_max_pending: MAX_PENDING_UPLOADS,
  })
  if (reserveError) throw new Error(`reserve_upload failed: ${reserveError.message}`)
  if (reserved === 'quota' || reserved === 'too_many_pending') return { ok: false, error: reserved }
  if (reserved !== 'ok') throw new Error(`reserve_upload returned ${reserved}`)

  const { data, error } = await admin.storage.from('originals').createSignedUploadUrl(path)
  if (error || !data) {
    await admin.from('pending_uploads').delete().eq('id', artworkId)
    throw new Error(`createSignedUploadUrl failed: ${error?.message}`)
  }
  return { ok: true, artworkId, path, token: data.token }
}

/**
 * Step 2: after the browser has uploaded the original, verify it really is a
 * usable image, write the public preview + thumbnail and create the artwork.
 * Every failure after the path is confirmed as the caller's own deletes the
 * original and any derivatives, so rejected files never eat into the quota.
 */
export async function finalizeArtwork(input: {
  artworkId: string
  path: string
  fields: unknown
}): Promise<FinalizeResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'auth' }
  const artworkId = typeof input?.artworkId === 'string' ? input.artworkId : ''
  const path = typeof input?.path === 'string' ? input.path : ''
  const ownPaths = ['jpg', 'png'].map((ext) => `${user.id}/${artworkId}.${ext}`)
  if (!UUID.test(artworkId) || !path.startsWith(`${user.id}/`) || !ownPaths.includes(path)) {
    return { ok: false, error: 'auth' }
  }

  const admin = createAdminSupabase()
  try {
    return await finalizeOwnUpload(admin, user, artworkId, path, input.fields)
  } finally {
    // Success or failure, the upload is no longer in flight.
    const { error } = await admin.from('pending_uploads').delete().eq('id', artworkId).eq('user_id', user.id)
    if (error) console.error('pending upload release failed', error.message)
  }
}

async function finalizeOwnUpload(
  admin: Admin,
  user: { id: string; displayName: string },
  artworkId: string,
  path: string,
  inputFields: unknown,
): Promise<FinalizeResult> {
  // Never clean up behind an artwork that already exists (double submit).
  const { data: existing } = await admin.from('artworks').select('id').eq('id', artworkId).maybeSingle()
  if (existing) return { ok: false, error: 'auth' }

  const { previewPath, thumbPath } = derivativePaths(user.id, artworkId)
  const cleanup = async () => {
    await admin.storage.from('originals').remove([path])
    await admin.storage.from('previews').remove([previewPath, thumbPath])
  }
  const fail = async (error: Exclude<FinalizeResult, { ok: true }>['error'], fieldErrors?: Record<string, string>) => {
    await cleanup()
    return fieldErrors ? { ok: false as const, error, fieldErrors } : { ok: false as const, error }
  }

  try {
    const parsed = artworkFieldsSchema.safeParse(inputFields)
    if (!parsed.success) return await fail('invalid_fields', fieldErrorsOf(parsed.error))
    const fields = parsed.data

    const { data: blob, error: downloadError } = await admin.storage.from('originals').download(path)
    if (downloadError || !blob) return await fail('not_image')
    const original = Buffer.from(await blob.arrayBuffer())

    // `used` now includes the original; leave room for the derivatives too.
    const used = await storageUsed(admin, user.id)
    if (!quotaCheck(used - original.length, original.length).ok) return await fail('quota')

    let rendered: Awaited<ReturnType<typeof renderDerivatives>>
    try {
      rendered = await renderDerivatives(original, { watermark: fields.watermark, artistName: user.displayName })
    } catch (e) {
      // A valid header with a corrupt body surfaces as a raw sharp error.
      return await fail(e instanceof InvalidImageError ? e.code : 'not_image')
    }

    await saveArtwork(admin, {
      userId: user.id,
      artworkId,
      originalPath: path,
      originalBytes: original.length,
      rendered,
      fields,
    })
    return { ok: true, id: artworkId }
  } catch (e) {
    await cleanup()
    throw e
  }
}
