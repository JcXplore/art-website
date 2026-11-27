import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Avatar } from '@/components/artist/Avatar'
import { Pagination } from '@/components/Pagination'
import { getArtists } from '@/lib/data/artists'
import css from './artists.module.css'

export const metadata: Metadata = { title: 'Artists' }

const href = (page: number) => (page > 1 ? `/artists?page=${page}` : '/artists')

export default async function ArtistsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const raw = (await searchParams).page
  const n = Number(Array.isArray(raw) ? raw[0] : raw)
  const page = Number.isInteger(n) && n > 1 ? n : 1
  const { items, pageCount } = await getArtists(page)
  if (items.length === 0 && page > 1 && pageCount > 0) redirect(href(pageCount))

  return (
    <main className={css.page}>
      <h1 className="display">Artists</h1>
      <p className={css.intro}>The people behind the work in the gallery.</p>
      {items.length === 0 ? (
        <p className={css.empty}>No artists have shared work yet.</p>
      ) : (
        <ul className={css.directory}>
          {items.map((a) => (
            <li key={a.id}>
              <Link href={`/artists/${a.handle}`} className={css.artistLink}>
                <Avatar url={a.avatarUrl} name={a.displayName} size={120} />
                <span className={css.name}>{a.displayName}</span>
                <span className="label">
                  {a.artworkCount} {a.artworkCount === 1 ? 'work' : 'works'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pageCount={pageCount} href={href} />
    </main>
  )
}
