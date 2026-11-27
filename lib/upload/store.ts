import type { SupabaseClient } from '@supabase/supabase-js'
import type { RenderResult } from '@/lib/images/preview'
import type { Database } from '@/lib/supabase/types'
import type { ArtworkFields } from './validate'

export function derivativePaths(userId: string, artworkId: string) {
  return {
    previewPath: `${userId}/${artworkId}-preview.jpg`,
    thumbPath: `${userId}/${artworkId}-thumb.jpg`,
  }
}

/**
 * Writes the public preview + thumbnail and inserts the artwork row. Must be
 * called with the service-role client: users can't write previews or insert
 * artworks themselves. Throws on any storage/database error; callers clean up.
 */
export async function saveArtwork(
  admin: SupabaseClient<Database>,
  a: {
    userId: string
    artworkId: string
    originalPath: string
    originalBytes: number
    rendered: RenderResult
    fields: ArtworkFields
  },
): Promise<void> {
  const { previewPath, thumbPath } = derivativePaths(a.userId, a.artworkId)
  const opts = { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' }
  for (const [p, body] of [
    [previewPath, a.rendered.preview],
    [thumbPath, a.rendered.thumb],
  ] as const) {
    const { error } = await admin.storage.from('previews').upload(p, body, opts)
    if (error) throw new Error(`preview upload failed: ${error.message}`)
  }

  const { error } = await admin.from('artworks').insert({
    id: a.artworkId,
    artist_id: a.userId,
    title: a.fields.title,
    description: a.fields.description,
    medium: a.fields.medium,
    styles: a.fields.styles,
    status: a.fields.status,
    price: a.fields.price,
    watermark: a.fields.watermark,
    original_path: a.originalPath,
    preview_path: previewPath,
    thumb_path: thumbPath,
    width: a.rendered.width,
    height: a.rendered.height,
    stored_bytes: a.originalBytes + a.rendered.preview.length + a.rendered.thumb.length,
  })
  if (error) throw new Error(`artwork insert failed: ${error.message}`)
}
