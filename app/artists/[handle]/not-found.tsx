import Link from 'next/link'
import css from '@/app/artwork/[id]/artwork.module.css'

export default function ArtistNotFound() {
  return (
    <main className={css.notFound}>
      <h1 className="display">Not found</h1>
      <p>We couldn&rsquo;t find that artist.</p>
      <Link href="/artists" className="btn btn--solid">
        Browse artists
      </Link>
    </main>
  )
}
