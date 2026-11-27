'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import css from './FeaturedCarousel.module.css'

/** Horizontal scroll-snap track of artwork cards with previous/next buttons. */
export function FeaturedCarousel({ children }: { children: React.ReactNode[] }) {
  const track = useRef<HTMLDivElement>(null)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(false)

  useEffect(() => {
    const el = track.current
    if (!el) return
    const update = () => {
      setAtStart(el.scrollLeft <= 1)
      setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 1)
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      el.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  function page(dir: 1 | -1) {
    const el = track.current
    if (!el) return
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: smooth ? 'smooth' : 'auto' })
  }

  return (
    <section className={css.featured} aria-labelledby="featured-title">
      <div className={css.head}>
        <h2 id="featured-title" className={`display ${css.title}`}>
          Featured works
        </h2>
        <div className={css.controls}>
          <Link href="/gallery" className={`label ${css.more}`}>
            View gallery
          </Link>
          <button
            type="button"
            className={css.arrow}
            aria-label="Previous works"
            disabled={atStart}
            onClick={() => page(-1)}
          >
            <span aria-hidden="true">←</span>
          </button>
          <button type="button" className={css.arrow} aria-label="Next works" disabled={atEnd} onClick={() => page(1)}>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      <div ref={track} className={css.track} role="region" aria-label="Featured works (scrollable)" tabIndex={0} data-drift="">
        <ul className={css.list}>
          {children.map((child, i) => (
            <li key={i} className={css.slide}>
              {child}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
