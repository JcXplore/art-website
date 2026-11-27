import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArtworkImage } from '@/components/artwork/ArtworkImage'
import { ArtworkCard } from '@/components/artwork/ArtworkCard'
import { PriceTag } from '@/components/artwork/PriceTag'
import { LikeButton } from '@/components/artwork/LikeButton'
import { ShareButton } from '@/components/artwork/ShareButton'
import { AddToCartButton } from '@/components/artwork/AddToCartButton'
import { siteConfig } from '@/lib/config'
import { getArtwork, getLikedIds, getMoreFromArtist } from '@/lib/data/artworks'
import { getCurrentUser } from '@/lib/supabase/server'
import { mediumLabel, styleLabel } from '@/lib/taxonomy'
import { ReportDialog } from './ReportDialog'
import css from './artwork.module.css'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const art = await getArtwork(id)
  if (!art) return { title: 'Artwork not found' }
  const title = `${art.title} by ${art.artistName} — ${siteConfig.name}`
  const description = art.description?.trim()
    ? art.description.trim().slice(0, 160)
    : `${mediumLabel(art.medium)} by ${art.artistName}`
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      images: [{ url: art.previewUrl, width: art.width, height: art.height }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [art.previewUrl] },
  }
}

export default async function ArtworkPage({ params }: Props) {
  const { id } = await params
  const art = await getArtwork(id)
  if (!art) notFound()

  const [more, user] = await Promise.all([getMoreFromArtist(art.artistId, art.id), getCurrentUser()])
  const ids = [art.id, ...more.map((m) => m.id)]
  const liked = user ? await getLikedIds(user.id, ids) : new Set<string>()

  return (
    <main className={css.page}>
      <div className={css.layout}>
        <div className={css.media}>
          <ArtworkImage
            src={art.previewUrl}
            alt={`${art.title} by ${art.artistName}`}
            width={art.width}
            height={art.height}
            sizes="(max-width: 900px) 100vw, 60vw"
            priority
          />
        </div>
        <div className={css.details}>
          <h1 className={`display ${css.title}`}>{art.title}</h1>
          <p className={css.artist}>
            by <Link href={`/artists/${art.artistHandle}`}>{art.artistName}</Link>
          </p>
          <PriceTag className={`label ${css.price}`} status={art.status} price={art.price} currency={art.currency} />
          <ul className={css.tags} aria-label="Medium and styles">
            <li className="label">{mediumLabel(art.medium)}</li>
            {art.styles.map((s) => (
              <li key={s} className="label">
                {styleLabel(s)}
              </li>
            ))}
          </ul>
          {art.description && <p className={css.description}>{art.description}</p>}
          <div className={css.actions}>
            <LikeButton artworkId={art.id} title={art.title} initialLiked={liked.has(art.id)} initialCount={art.likeCount} />
            <ShareButton artworkId={art.id} title={art.title} imageUrl={art.previewUrl} />
            {art.status === 'for_sale' && <AddToCartButton artworkId={art.id} title={art.title} />}
          </div>
          <ReportDialog artworkId={art.id} />
          {art.artistBio && <p className={css.bio}>{art.artistBio}</p>}
        </div>
      </div>

      {more.length > 0 && (
        <section className={css.more} aria-labelledby="more-heading">
          <h2 id="more-heading" className={`display ${css.moreTitle}`}>
            More from {art.artistName}
          </h2>
          <div className={css.grid}>
            {more.map((card) => (
              <ArtworkCard key={card.id} card={card} liked={liked.has(card.id)} />
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
