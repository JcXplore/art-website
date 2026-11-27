import Link from 'next/link'
import css from './artwork.module.css'

export default function ArtworkNotFound() {
  return (
    <main className={css.notFound}>
      <h1 className="display">Not found</h1>
      <p>We couldn&rsquo;t find that artwork. It may have been moved or removed.</p>
      <Link href="/gallery" className="btn btn--solid">
        Back to the gallery
      </Link>
    </main>
  )
}
