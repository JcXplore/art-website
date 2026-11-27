import Link from 'next/link'
import css from './Pagination.module.css'

/** Page numbers to show: first, last, and a window around the current page. */
function pageList(current: number, count: number): (number | 'gap')[] {
  const keep = new Set([1, count, current - 1, current, current + 1])
  const nums = [...keep].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b)
  return nums.flatMap((n, i) => (i > 0 && n - nums[i - 1] > 1 ? ['gap' as const, n] : [n]))
}

/** Numbered pagination; `href` builds the link for a page number. */
export function Pagination({ page, pageCount, href }: { page: number; pageCount: number; href: (page: number) => string }) {
  if (pageCount <= 1) return null
  return (
    <nav aria-label="Pagination" className={css.pagination}>
      {page > 1 && (
        <Link href={href(page - 1)} className={css.pageLink} rel="prev">Previous</Link>
      )}
      {pageList(page, pageCount).map((n, i) =>
        n === 'gap' ? (
          <span key={`gap${i}`} aria-hidden="true" className={css.gap}>…</span>
        ) : (
          <Link
            key={n}
            href={href(n)}
            className={css.pageLink}
            aria-label={`Page ${n}`}
            aria-current={n === page ? 'page' : undefined}
          >
            {n}
          </Link>
        ),
      )}
      {page < pageCount && (
        <Link href={href(page + 1)} className={css.pageLink} rel="next">Next</Link>
      )}
    </nav>
  )
}
