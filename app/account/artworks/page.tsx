import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Pagination } from '@/components/Pagination'
import { PriceTag } from '@/components/artwork/PriceTag'
import { getArtistArtworks } from '@/lib/data/artists'
import { parsePage } from '@/lib/pagination'
import { getCurrentUser } from '@/lib/supabase/server'
import { mediumLabel } from '@/lib/taxonomy'
import { AccountNav } from '../AccountNav'
import { DeleteArtworkButton } from './DeleteArtworkButton'
import css from '../account.module.css'

export const metadata: Metadata = { title: 'My artworks' }

const href = (page: number) => (page > 1 ? `/account/artworks?page=${page}` : '/account/artworks')

export default async function MyArtworksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/sign-in?next=%2Faccount%2Fartworks')
  const page = parsePage((await searchParams).page)
  const { items: works, pageCount } = await getArtistArtworks(user.id, page)
  if (works.length === 0 && page > 1 && pageCount > 0) redirect(href(pageCount))

  return (
    <main className={css.page}>
      <h1 className="display">My artworks</h1>
      <AccountNav current="/account/artworks" />
      {works.length === 0 ? (
        <div className={css.empty}>
          <p>You haven’t uploaded anything yet.</p>
          <Link href="/upload" className="btn btn--solid">
            Upload artwork
          </Link>
        </div>
      ) : (
        <ul className={css.list}>
          {works.map((w) => (
            <li key={w.id} className={css.item}>
              <Link href={`/artwork/${w.id}`} className={css.thumb} tabIndex={-1} aria-hidden="true">
                <Image src={w.thumbUrl} alt="" width={88} height={88} sizes="88px" />
              </Link>
              <div className={css.itemBody}>
                <h2 className={css.itemTitle}>
                  <Link href={`/artwork/${w.id}`}>{w.title}</Link>
                </h2>
                <p className={`label ${css.itemMeta}`}>
                  {mediumLabel(w.medium)} · <PriceTag status={w.status} price={w.price} currency={w.currency} />
                </p>
                <div className={css.itemActions}>
                  <Link href={`/account/artworks/${w.id}/edit`} className="btn btn--outline" aria-label={`Edit ${w.title}`}>
                    Edit
                  </Link>
                  <DeleteArtworkButton artworkId={w.id} title={w.title} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pageCount={pageCount} href={href} />
    </main>
  )
}
