import type { Metadata } from 'next'
import { cache } from 'react'
import { notFound, redirect } from 'next/navigation'
import { ArtworkCard } from '@/components/artwork/ArtworkCard'
import { Avatar } from '@/components/artist/Avatar'
import { Pagination } from '@/components/Pagination'
import { siteConfig } from '@/lib/config'
import { getArtistArtworks, getArtistByHandle } from '@/lib/data/artists'
import { getLikedIds } from '@/lib/data/artworks'
import { parsePage } from '@/lib/pagination'
import { getCurrentUser } from '@/lib/supabase/server'
import css from '../artists.module.css'

type Props = {
  params: Promise<{ handle: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const loadArtist = cache((handle: string) => getArtistByHandle(handle))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const artist = await loadArtist((await params).handle)
  if (!artist) return { title: 'Artist not found' }
  return {
    title: `${artist.displayName} — ${siteConfig.name}`,
    description: artist.bio?.slice(0, 160) || `Work by ${artist.displayName}`,
  }
}

export default async function ArtistPage({ params, searchParams }: Props) {
  const artist = await loadArtist((await params).handle)
  if (!artist) notFound()

  const page = parsePage((await searchParams).page)
  const href = (p: number) => (p > 1 ? `/artists/${artist.handle}?page=${p}` : `/artists/${artist.handle}`)
  const [{ items: works, pageCount }, user] = await Promise.all([getArtistArtworks(artist.id, page), getCurrentUser()])
  if (works.length === 0 && page > 1 && pageCount > 0) redirect(href(pageCount))
  const liked = user ? await getLikedIds(user.id, works.map((w) => w.id)) : new Set<string>()

  return (
    <main className={css.page}>
      <header className={css.profile}>
        <div className={css.profileHead}>
          <Avatar url={artist.avatarUrl} name={artist.displayName} size={112} />
          <h1 className={`display ${css.profileName}`}>{artist.displayName}</h1>
        </div>
        {artist.bio && <p className={css.bio}>{artist.bio}</p>}
        {artist.links.length > 0 && (
          <ul className={css.links} aria-label="Links">
            {artist.links.map((l, i) => (
              <li key={i}>
                <a href={l.url} className="btn btn--outline" target="_blank" rel="noopener noreferrer nofollow">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </header>

      <section aria-labelledby="works-title">
        <h2 id="works-title" className={`display ${css.worksTitle}`}>
          Works ({artist.artworkCount})
        </h2>
        {works.length === 0 ? (
          <p>No work shared yet.</p>
        ) : (
          <div className={css.grid}>
            {works.map((card) => (
              <ArtworkCard key={card.id} card={card} liked={liked.has(card.id)} />
            ))}
          </div>
        )}
        <Pagination page={page} pageCount={pageCount} href={href} />
      </section>
    </main>
  )
}
