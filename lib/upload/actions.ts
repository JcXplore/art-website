'use server'

import { randomUUID } from 'node:crypto'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { getCurrentUser } from '@/lib/supabase/server'
import { InvalidImageError, renderDerivatives, type InvalidImageCode } from '@/lib/images/preview'
import { artworkFieldsSchema, fieldErrorsOf, validateFileMeta } from './validate'
import { quotaCheck } from './quota'

export type UploadTargetResult =
  | { ok: true; artworkId: string; path: string; token: string }
  | { ok: false; error: 'auth' | 'unsupported_type' | 'too_large' | 'quota' }

export type FinalizeResult =
  | { ok: true; id: string }
  | {
      ok: false
      error: 'auth' | 'invalid_fields' | 'quota' | InvalidImageCode
      fieldErrors?: Record<string, string>
    }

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
 */
export async function createUploadTarget(meta: { type: string; size: number }): Promise<UploadTargetResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'auth' }
  const valid = validateFileMeta({ type: String(meta?.type), size: Number(meta?.size) })
  if (!valid.ok) return valid

  const admin = createAdminSupabase()
  if (!quotaCheck(await storageUsed(admin, user.id), meta.size).ok) return { ok: false, error: 'quota' }

  const artworkId = randomUUID()
  const path = `${user.id}/${artworkId}.${meta.type === 'image/png' ? 'png' : 'jpg'}`
  const { data, error } = await admin.storage.from('originals').createSignedUploadUrl(path)
  if (error || !data) throw new Error(`createSignedUploadUrl failed: ${error?.message}`)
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
  const ownPath = new RegExp(`^${user.id}/${artworkId}\\.(jpg|png)$`)
  if (!UUID.test(artworkId) || !path.startsWith(`${user.id}/`) || !ownPath.test(path)) {
    return { ok: false, error: 'auth' }
  }

  const admin = createAdminSupabase()
  // Never clean up behind an artwork that already exists (double submit).
  const { data: existing } = await admin.from('artworks').select('id').eq('id', artworkId).maybeSingle()
  if (existing) return { ok: false, error: 'auth' }

  const previewPath = `${user.id}/${artworkId}-preview.jpg`
  const thumbPath = `${user.id}/${artworkId}-thumb.jpg`
  const cleanup = async () => {
    await admin.storage.from('originals').remove([path])
    await admin.storage.from('previews').remove([previewPath, thumbPath])
  }
  const fail = async (error: Exclude<FinalizeResult, { ok: true }>['error'], fieldErrors?: Record<string, string>) => {
    await cleanup()
    return fieldErrors ? { ok: false as const, error, fieldErrors } : { ok: false as const, error }
  }

  try {
    const parsed = artworkFieldsSchema.safeParse(input.fields)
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

    const previews = admin.storage.from('previews')
    const opts = { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' }
    for (const [p, body] of [
      [previewPath, rendered.preview],
      [thumbPath, rendered.thumb],
    ] as const) {
      const { error } = await previews.upload(p, body, opts)
      if (error) throw new Error(`preview upload failed: ${error.message}`)
    }

    const { error: insertError } = await admin.from('artworks').insert({
      id: artworkId,
      artist_id: user.id,
      title: fields.title,
      description: fields.description,
      medium: fields.medium,
      styles: fields.styles,
      status: fields.status,
      price: fields.price,
      watermark: fields.watermark,
      original_path: path,
      preview_path: previewPath,
      thumb_path: thumbPath,
      width: rendered.width,
      height: rendered.height,
      stored_bytes: original.length + rendered.preview.length + rendered.thumb.length,
    })
    if (insertError) throw new Error(`artwork insert failed: ${insertError.message}`)
    return { ok: true, id: artworkId }
  } catch (e) {
    await cleanup()
    throw e
  }
}
