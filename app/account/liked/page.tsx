import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArtworkCard } from '@/components/artwork/ArtworkCard'
import { getLikedArtworks } from '@/lib/data/artists'
import { getCurrentUser } from '@/lib/supabase/server'
import { AccountNav } from '../AccountNav'
import css from '../account.module.css'

export const metadata: Metadata = { title: 'Your inspiration board' }

export default async function LikedPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/sign-in?next=%2Faccount%2Fliked')
  const works = await getLikedArtworks(user.id)

  return (
    <main className={css.page}>
      <h1 className="display">Your inspiration board</h1>
      <AccountNav current="/account/liked" />
      {works.length === 0 ? (
        <div className={css.empty}>
          <p>Nothing here yet. Tap the heart on any piece you love and it will be saved here.</p>
          <Link href="/gallery" className="btn btn--solid">
            Browse the gallery
          </Link>
        </div>
      ) : (
        <div className={css.grid}>
          {works.map((card) => (
            <ArtworkCard key={card.id} card={card} liked />
          ))}
        </div>
      )}
    </main>
  )
}
