import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArtworkImage } from '@/components/artwork/ArtworkImage'
import { previewPublicUrl } from '@/lib/data/artworks'
import { createServerSupabase, getCurrentUser } from '@/lib/supabase/server'
import { EditArtworkForm } from './EditArtworkForm'
import css from '../../../account.module.css'

export const metadata: Metadata = { title: 'Edit artwork' }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditArtworkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getCurrentUser()
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/account/artworks/${id}/edit`)}`)
  if (!UUID.test(id)) notFound()

  const supabase = await createServerSupabase()
  const { data: art, error } = await supabase
    .from('artworks')
    .select('id, title, description, medium, styles, status, price, watermark, thumb_path, width, height')
    .eq('id', id)
    .eq('artist_id', user.id)
    .maybeSingle()
  if (error) throw error
  if (!art) notFound()

  return (
    <main className={css.page}>
      <h1 className="display">Edit artwork</h1>
      <p className={css.intro}>
        <Link href="/account/artworks" className={css.links}>
          Back to my artworks
        </Link>
      </p>
      <div style={{ maxWidth: 240, marginBottom: 32 }}>
        <ArtworkImage
          src={previewPublicUrl(art.thumb_path)}
          alt={`Current image for ${art.title}`}
          width={art.width ?? 4}
          height={art.height ?? 3}
          sizes="240px"
        />
      </div>
      <EditArtworkForm
        artworkId={art.id}
        watermark={art.watermark}
        initial={{
          title: art.title,
          description: art.description ?? '',
          medium: art.medium,
          styles: art.styles,
          status: art.status,
          price: art.price === null ? '' : String(art.price),
        }}
      />
    </main>
  )
}
