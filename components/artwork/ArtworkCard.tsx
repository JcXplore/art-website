import Link from 'next/link'
import type { ArtworkCard as Card } from '@/lib/supabase/types'
import { ArtworkImage } from './ArtworkImage'
import { PriceTag } from './PriceTag'
import { LikeButton } from './LikeButton'
import { ShareButton } from './ShareButton'
import { AddToCartButton } from './AddToCartButton'
import styles from './ArtworkCard.module.css'

export function ArtworkCard({ card, liked }: { card: Card; liked: boolean }) {
  return (
    <article className={styles.card}>
      <Link href={`/artwork/${card.id}`} className={styles.imageLink} aria-label={`View ${card.title}`}>
        <ArtworkImage
          src={card.thumbUrl}
          alt={`${card.title} by ${card.artistName}`}
          width={card.width}
          height={card.height}
          sizes="(max-width: 600px) 100vw, (max-width: 1024px) 50vw, 25vw"
        />
      </Link>
      <h3 className={styles.title}>
        <Link href={`/artwork/${card.id}`}>{card.title}</Link>
      </h3>
      <p className={styles.artist}>
        <Link href={`/artists/${card.artistHandle}`}>{card.artistName}</Link>
      </p>
      <PriceTag className={`label ${styles.price}`} status={card.status} price={card.price} currency={card.currency} />
      <div className={styles.actions}>
        <LikeButton artworkId={card.id} title={card.title} initialLiked={liked} initialCount={card.likeCount} />
        <ShareButton artworkId={card.id} title={card.title} imageUrl={card.previewUrl} />
        {card.status === 'for_sale' && <AddToCartButton artworkId={card.id} title={card.title} />}
      </div>
    </article>
  )
}
