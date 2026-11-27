import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArtworkCard } from '@/components/artwork/ArtworkCard'
import { getCurrentUser } from '@/lib/supabase/server'
import { getGalleryPage, getLikedIds } from '@/lib/data/artworks'
import { parseGalleryParams, toSearchParams } from '@/lib/gallery/params'
import { Filters } from './Filters'
import { Pagination } from './Pagination'
import css from './gallery.module.css'

export const metadata: Metadata = { title: 'Gallery' }

export default async function GalleryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = parseGalleryParams(await searchParams)
  const { items, total, pageCount } = await getGalleryPage(params)

  if (items.length === 0 && total > 0) {
    // Page number past the end: send the visitor to the last page.
    const qs = toSearchParams({ ...params, page: pageCount }).toString()
    redirect(qs ? `/gallery?${qs}` : '/gallery')
  }

  const user = await getCurrentUser()
  const liked = user ? await getLikedIds(user.id, items.map((i) => i.id)) : new Set<string>()

  return (
    <main className={css.page}>
      <h1 className="display">Gallery</h1>
      <Filters key={params.q ?? ""} params={params} />
      <p className={`label ${css.count}`} aria-live="polite">
        {total} {total === 1 ? 'work' : 'works'}
      </p>
      {items.length === 0 ? (
        <div className={css.empty}>
          <p>Nothing matches yet — try fewer filters.</p>
          <Link href="/gallery" className="btn btn--outline">Clear filters</Link>
        </div>
      ) : (
        <div className={css.grid}>
          {items.map((card) => (
            <ArtworkCard key={card.id} card={card} liked={liked.has(card.id)} />
          ))}
        </div>
      )}
      <Pagination params={params} pageCount={pageCount} />
    </main>
  )
}
