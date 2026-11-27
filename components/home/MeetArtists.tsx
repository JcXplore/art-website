import Link from 'next/link'
import type { ArtistCard } from '@/lib/supabase/types'
import { Avatar } from '@/components/artist/Avatar'
import { Reveal } from '@/components/motion/Reveal'
import css from './MeetArtists.module.css'

export function MeetArtists({ artists }: { artists: ArtistCard[] }) {
  if (artists.length === 0) return null
  return (
    <section className={css.meet} aria-labelledby="meet-title">
      <Reveal className={css.head}>
        <h2 id="meet-title" className={`display ${css.title}`}>
          Meet the artists
        </h2>
        <Link href="/artists" className={`label ${css.more}`}>
          All artists
        </Link>
      </Reveal>
      <Reveal>
        <ul className={css.list} aria-label="Featured artists">
          {artists.map((a) => (
            <li key={a.id}>
              <Link href={`/artists/${a.handle}`} className={css.artist}>
                <Avatar url={a.avatarUrl} name={a.displayName} size={132} />
                <span className={css.name}>{a.displayName}</span>
                <span className={`label ${css.count}`}>
                  {a.artworkCount} {a.artworkCount === 1 ? 'work' : 'works'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  )
}
