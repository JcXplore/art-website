'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MEDIUMS, STYLES, isMedium, type Style } from '@/lib/taxonomy'
import { siteConfig } from '@/lib/config'
import { toSearchParams, type GalleryParams, type GallerySort } from '@/lib/gallery/params'
import css from './gallery.module.css'

export function Filters({ params }: { params: GalleryParams }) {
  const router = useRouter()
  const [q, setQ] = useState(params.q ?? '')

  function go(next: Partial<GalleryParams>) {
    const qs = toSearchParams({ ...params, ...next, page: 1 }).toString()
    router.push(qs ? `/gallery?${qs}` : '/gallery')
  }

  function toggleStyle(s: Style) {
    const has = params.styles.includes(s)
    if (!has && params.styles.length >= siteConfig.maxStyles) return
    go({ styles: has ? params.styles.filter((x) => x !== s) : [...params.styles, s] })
  }

  const active = Boolean(params.medium || params.styles.length || params.q)

  return (
    <section className={css.filters} aria-label="Filter the gallery">
      <form
        className={css.search}
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          go({ q: q.trim() || undefined })
        }}
      >
        <label htmlFor="gallery-q" className="label">Search</label>
        <div className={css.searchRow}>
          <input
            id="gallery-q"
            type="search"
            className={css.input}
            value={q}
            maxLength={80}
            placeholder="Title or artist"
            onChange={(e) => setQ(e.target.value)}
          />
          <button type="submit" className="btn btn--solid">Search</button>
        </div>
      </form>

      <div className={css.selects}>
        <div className={css.field}>
          <label htmlFor="gallery-medium" className="label">Medium</label>
          <select
            id="gallery-medium"
            className={css.input}
            value={params.medium ?? ''}
            onChange={(e) => go({ medium: isMedium(e.target.value) ? e.target.value : undefined })}
          >
            <option value="">All mediums</option>
            {MEDIUMS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>
        <div className={css.field}>
          <label htmlFor="gallery-sort" className="label">Sort</label>
          <select
            id="gallery-sort"
            className={css.input}
            value={params.sort}
            onChange={(e) => go({ sort: e.target.value as GallerySort })}
          >
            <option value="newest">Newest</option>
            <option value="most_liked">Most liked</option>
          </select>
        </div>
      </div>

      <div role="group" aria-label="Styles" className={css.chips}>
        {STYLES.map((s) => {
          const on = params.styles.includes(s.value)
          return (
            <button
              key={s.value}
              type="button"
              className={css.chip}
              aria-pressed={on}
              onClick={() => toggleStyle(s.value)}
            >
              {s.label}
            </button>
          )
        })}
      </div>

      {active && (
        <Link href="/gallery" className={css.clear}>Clear filters</Link>
      )}
    </section>
  )
}
