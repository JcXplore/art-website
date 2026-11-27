import Link from 'next/link'
import { toSearchParams, type GalleryParams } from '@/lib/gallery/params'
import css from './gallery.module.css'

/** Page numbers to show: first, last, and a window around the current page. */
function pageList(current: number, count: number): (number | 'gap')[] {
  const keep = new Set([1, count, current - 1, current, current + 1])
  const nums = [...keep].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b)
  return nums.flatMap((n, i) => (i > 0 && n - nums[i - 1] > 1 ? ['gap' as const, n] : [n]))
}

export function Pagination({ params, pageCount }: { params: GalleryParams; pageCount: number }) {
  if (pageCount <= 1) return null
  const href = (page: number) => {
    const qs = toSearchParams({ ...params, page }).toString()
    return qs ? `/gallery?${qs}` : '/gallery'
  }
  return (
    <nav aria-label="Pagination" className={css.pagination}>
      {params.page > 1 && (
        <Link href={href(params.page - 1)} className={css.pageLink} rel="prev">Previous</Link>
      )}
      {pageList(params.page, pageCount).map((n, i) =>
        n === 'gap' ? (
          <span key={`gap${i}`} aria-hidden="true" className={css.gap}>…</span>
        ) : (
          <Link
            key={n}
            href={href(n)}
            className={css.pageLink}
            aria-label={`Page ${n}`}
            aria-current={n === params.page ? 'page' : undefined}
          >
            {n}
          </Link>
        ),
      )}
      {params.page < pageCount && (
        <Link href={href(params.page + 1)} className={css.pageLink} rel="next">Next</Link>
      )}
    </nav>
  )
}
