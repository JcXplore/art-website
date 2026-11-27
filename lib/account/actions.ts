'use server'

import sharp from 'sharp'
import { MAX_INPUT_PIXELS } from '@/lib/config'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { createServerSupabase, getCurrentUser } from '@/lib/supabase/server'
import { artworkFieldsSchema, fieldErrorsOf } from '@/lib/upload/validate'
import { AVATAR_MAX_BYTES, AVATAR_SIZE, linksFromFormData, profileErrorsOf, profileSchema } from './schema'

export type UpdateProfileResult =
  | { ok: true }
  | { ok: false; error: 'auth' | 'avatar_type' | 'avatar_too_large' | 'avatar_dimensions' }
  | { ok: false; error: 'invalid'; fieldErrors: Record<string, string> }

export type UpdateArtworkResult =
  | { ok: true }
  | { ok: false; error: 'auth' | 'not_found' }
  | { ok: false; error: 'invalid_fields'; fieldErrors: Record<string, string> }

export type DeleteArtworkResult = { ok: true } | { ok: false; error: 'auth' | 'not_found' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const text = (fd: FormData, k: string) => {
  const v = fd.get(k)
  return typeof v === 'string' ? v : ''
}

type AvatarError = 'avatar_type' | 'avatar_too_large' | 'avatar_dimensions'

/** Sniffs the real format (never trusts the MIME type) and renders a square JPEG. */
async function renderAvatar(file: Blob): Promise<Buffer | AvatarError> {
  if (file.size > AVATAR_MAX_BYTES) return 'avatar_too_large'
  const input = Buffer.from(await file.arrayBuffer())
  const open = () => sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
  try {
    const { format, width, height } = await open().metadata()
    if (format !== 'jpeg' && format !== 'png') return 'avatar_type'
    // Refuse decompression bombs from the header, before decoding.
    if (!width || !height) return 'avatar_type'
    if (width * height > MAX_INPUT_PIXELS) return 'avatar_dimensions'
    return await open()
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover' })
      .flatten({ background: '#F6F2EB' })
      .jpeg({ quality: 85 })
      .toBuffer()
  } catch (e) {
    return e instanceof Error && /pixel limit/i.test(e.message) ? 'avatar_dimensions' : 'avatar_type'
  }
}

/**
 * Updates the signed-in user's display name, bio, links and (optionally)
 * avatar. The avatar goes to the public previews bucket, which only the
 * service role may write, so it is written with the admin client after the
 * caller is verified.
 */
export async function updateProfile(formData: FormData): Promise<UpdateProfileResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'auth' }

  const parsed = profileSchema.safeParse({
    displayName: text(formData, 'displayName'),
    bio: text(formData, 'bio'),
    links: linksFromFormData(formData),
  })
  if (!parsed.success) return { ok: false, error: 'invalid', fieldErrors: profileErrorsOf(parsed.error) }

  // Clients may only write display_name, bio and links (column grants); the
  // avatar columns are set with the admin client once the caller is verified.
  const update = { display_name: parsed.data.displayName, bio: parsed.data.bio, links: parsed.data.links }

  const avatar = formData.get('avatar')
  let avatarPath: string | null = null
  let rendered: Buffer | null = null
  if (avatar instanceof Blob && avatar.size > 0) {
    const result = await renderAvatar(avatar)
    if (typeof result === 'string') return { ok: false, error: result }
    rendered = result
    avatarPath = `${user.id}/avatar.jpg`
  }

  const supabase = await createServerSupabase()
  const { error } = await supabase.from('profiles').update(update).eq('id', user.id)
  if (error) throw new Error(`profile update failed: ${error.message}`)

  if (rendered && avatarPath) {
    const admin = createAdminSupabase()
    const { error: uploadError } = await admin
      .storage.from('previews')
      .upload(avatarPath, rendered, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' })
    if (uploadError) throw new Error(`avatar upload failed: ${uploadError.message}`)
    const { error: avatarError } = await admin
      .from('profiles')
      .update({ avatar_path: avatarPath, avatar_updated_at: new Date().toISOString() })
      .eq('id', user.id)
    if (avatarError) throw new Error(`avatar update failed: ${avatarError.message}`)
  }
  return { ok: true }
}

/**
 * Edits an artwork's metadata. Only the columns owners are granted are
 * touched, through the user's own client so RLS enforces ownership. The image
 * can't be replaced, and the watermark is fixed at upload (changing it would
 * need the preview regenerated), so it is left as stored.
 */
export async function updateArtwork(id: string, fields: unknown): Promise<UpdateArtworkResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'auth' }
  if (typeof id !== 'string' || !UUID.test(id)) return { ok: false, error: 'not_found' }

  const supabase = await createServerSupabase()
  const { data: row, error: readError } = await supabase
    .from('artworks')
    .select('artist_id, watermark')
    .eq('id', id)
    .maybeSingle()
  if (readError) throw new Error(`artwork lookup failed: ${readError.message}`)
  if (!row) return { ok: false, error: 'not_found' }
  if (row.artist_id !== user.id) return { ok: false, error: 'auth' }

  const input = typeof fields === 'object' && fields !== null ? fields : {}
  const parsed = artworkFieldsSchema.safeParse({ ...input, watermark: row.watermark })
  if (!parsed.success) return { ok: false, error: 'invalid_fields', fieldErrors: fieldErrorsOf(parsed.error) }
  const f = parsed.data

  const { data: updated, error } = await supabase
    .from('artworks')
    .update({
      title: f.title,
      description: f.description,
      medium: f.medium,
      styles: f.styles,
      status: f.status,
      price: f.price,
    })
    .eq('id', id)
    .select('id')
  if (error) throw new Error(`artwork update failed: ${error.message}`)
  if (!updated?.length) return { ok: false, error: 'auth' }
  return { ok: true }
}

/**
 * Deletes an artwork the caller owns: the row (user's client, owner delete
 * policy) and then the original, preview and thumbnail objects (admin client;
 * users can't write the previews bucket).
 */
export async function deleteArtwork(id: string): Promise<DeleteArtworkResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'auth' }
  if (typeof id !== 'string' || !UUID.test(id)) return { ok: false, error: 'not_found' }

  const supabase = await createServerSupabase()
  const { data: row, error: readError } = await supabase
    .from('artworks')
    .select('artist_id, original_path, preview_path, thumb_path')
    .eq('id', id)
    .maybeSingle()
  if (readError) throw new Error(`artwork lookup failed: ${readError.message}`)
  if (!row) return { ok: false, error: 'not_found' }
  if (row.artist_id !== user.id) return { ok: false, error: 'auth' }

  const { data: deleted, error } = await supabase.from('artworks').delete().eq('id', id).select('id')
  if (error) throw new Error(`artwork delete failed: ${error.message}`)
  if (!deleted?.length) return { ok: false, error: 'auth' }

  // Paths come from the service-written row; still, only ever touch the caller's folder.
  const own = (p: string) => p.startsWith(`${user.id}/`)
  const admin = createAdminSupabase()
  const [orig, prev] = await Promise.all([
    admin.storage.from('originals').remove([row.original_path].filter(own)),
    admin.storage.from('previews').remove([row.preview_path, row.thumb_path].filter(own)),
  ])
  // The row is gone either way; a failed removal only leaves bytes behind.
  for (const r of [orig, prev]) if (r.error) console.error('artwork file removal failed', r.error.message)
  return { ok: true }
}
