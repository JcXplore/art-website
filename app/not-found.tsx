import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="prose">
      <h1 className="display">Not found</h1>
      <p>We couldn&rsquo;t find that page. It may have been moved or removed.</p>
      <Link href="/gallery" className="btn btn--solid">
        Back to the gallery
      </Link>
    </main>
  )
}
