'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArtworkImage } from '@/components/artwork/ArtworkImage'
import { relax, releaseVelocity, wrap } from '@/lib/motion/marquee'
import css from './FeaturedMarquee.module.css'

export type MarqueeItem = {
  id: string
  title: string
  artistName: string
  previewUrl: string
  width: number
  height: number
}

/** Slow leftward drift, in px/s. */
const CRUISE = -36
/** Beyond this a press becomes a drag and the click is cancelled. */
const DRAG_THRESHOLD = 6
const MAX_THROW = 3000

function Row({ items, copy = false }: { items: MarqueeItem[]; copy?: boolean }) {
  return (
    <ul
      className={css.row}
      aria-label={copy ? undefined : 'Featured works'}
      aria-hidden={copy || undefined}
      inert={copy}
    >
      {items.map((item) => (
        <li key={item.id} className={css.item}>
          <Link href={`/artwork/${item.id}`} className={css.card} draggable={false}>
            <span className={css.frame} style={{ aspectRatio: `${item.width} / ${item.height}` }}>
              <ArtworkImage
                src={item.previewUrl}
                alt=""
                width={item.width}
                height={item.height}
                sizes="(max-width: 720px) 70vw, 420px"
              />
            </span>
            <span className={css.caption}>
              <span className={css.title}>{item.title}</span>
              <span className={css.artist}>{item.artistName}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/**
 * Featured works as a slowly drifting row you can grab and throw. Drags track
 * the pointer 1:1, a throw keeps its momentum and eases back into the drift,
 * and the row pauses on hover, on keyboard focus, or with its Pause button.
 * With reduced motion it stays still (still draggable).
 */
export function FeaturedMarquee({ items }: { items: MarqueeItem[] }) {
  const viewport = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const firstRow = useRef<HTMLDivElement>(null)
  const [copies, setCopies] = useState(2)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(false)

  const motion = useRef({
    x: 0,
    v: CRUISE,
    period: 0,
    dragging: false,
    moved: false,
    startPointer: 0,
    startX: 0,
    samples: [] as { x: number; t: number }[],
    hovering: false,
    focused: false,
    paused: false,
    reduced: false,
  })

  useEffect(() => {
    motion.current.paused = paused
  }, [paused])

  // Reduced motion: no drift, no momentum.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => {
      setReduced(mq.matches)
      motion.current.reduced = mq.matches
      if (mq.matches) motion.current.v = 0
    }
    apply()
    mq.addEventListener?.('change', apply)
    return () => mq.removeEventListener?.('change', apply)
  }, [])

  // Measure one row (the loop period) and how many copies fill the screen.
  useEffect(() => {
    const row = firstRow.current
    const view = viewport.current
    if (!row || !view || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const period = row.offsetWidth
      motion.current.period = period
      motion.current.x = wrap(motion.current.x, period)
      if (period > 0) setCopies(Math.max(1, Math.ceil(view.clientWidth / period)) + 1)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(row)
    ro.observe(view)
    return () => ro.disconnect()
  }, [])

  // The animation loop: drift, glide after a throw, wrap seamlessly.
  useEffect(() => {
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const m = motion.current
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      if (!m.dragging) {
        const still = m.reduced || m.paused || m.hovering || m.focused
        // Stopping settles quickly (a pause should feel like one); a throw glides longer.
        m.v = m.reduced ? 0 : relax(m.v, still ? 0 : CRUISE, dt, still ? 0.3 : 0.7)
        if (still && Math.abs(m.v) < 0.5) m.v = 0
        m.x = wrap(m.x + m.v * dt, m.period)
      }
      if (strip.current) strip.current.style.transform = `translate3d(${m.x}px, 0, 0)`
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    const m = motion.current
    m.dragging = true
    m.moved = false
    m.startPointer = e.clientX
    m.startX = m.x
    m.samples = [{ x: e.clientX, t: e.timeStamp }]
    m.v = 0
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const view = viewport.current
    if (view && e.pointerType === 'mouse') {
      const r = view.getBoundingClientRect()
      view.style.setProperty('--cx', `${e.clientX - r.left}px`)
      view.style.setProperty('--cy', `${e.clientY - r.top}px`)
    }
    const m = motion.current
    if (!m.dragging) return
    const dx = e.clientX - m.startPointer
    if (!m.moved && Math.abs(dx) > DRAG_THRESHOLD) {
      m.moved = true
      // Capture only once it's really a drag, so plain clicks still reach the link.
      view?.setPointerCapture(e.pointerId)
      view?.setAttribute('data-dragging', '')
    }
    if (m.moved) m.x = wrap(m.startX + dx, m.period)
    m.samples.push({ x: e.clientX, t: e.timeStamp })
    if (m.samples.length > 12) m.samples.shift()
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const m = motion.current
    if (!m.dragging) return
    m.dragging = false
    viewport.current?.removeAttribute('data-dragging')
    const v = m.moved ? releaseVelocity(m.samples, e.timeStamp) : 0
    m.v = m.reduced ? 0 : Math.max(-MAX_THROW, Math.min(MAX_THROW, v))
  }

  return (
    <section className={css.section} aria-labelledby="featured-title">
      <div className={css.fresco} aria-hidden="true" />
      <div className={css.head}>
        <h2 id="featured-title" className={`display ${css.heading}`}>
          Featured works
        </h2>
        <div className={css.controls}>
          {!reduced && (
            <button
              type="button"
              className={`label ${css.control}`}
              aria-label={paused ? 'Play the moving gallery' : 'Pause the moving gallery'}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? 'Play' : 'Pause'}
            </button>
          )}
          <Link href="/gallery" className={`label ${css.control}`}>
            View gallery
          </Link>
        </div>
      </div>
      <div
        ref={viewport}
        className={css.viewport}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') motion.current.hovering = true
        }}
        onPointerLeave={() => {
          motion.current.hovering = false
        }}
        onFocus={(e) => {
          motion.current.focused = true
          // Bring a card reached with Tab fully into view.
          const view = viewport.current
          if (!view || !(e.target instanceof HTMLElement)) return
          const card = e.target.getBoundingClientRect()
          const box = view.getBoundingClientRect()
          const pad = 24
          let shift = 0
          if (card.left < box.left + pad) shift = box.left + pad - card.left
          else if (card.right > box.right - pad) shift = box.right - pad - card.right
          if (shift) motion.current.x = wrap(motion.current.x + shift, motion.current.period)
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) motion.current.focused = false
        }}
        onClickCapture={(e) => {
          // A drag that ends over a card must not open it.
          if (motion.current.moved) {
            e.preventDefault()
            e.stopPropagation()
            motion.current.moved = false
          }
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        <div ref={strip} className={css.strip}>
          <div ref={firstRow} className={css.rowWrap}>
            <Row items={items} />
          </div>
          {Array.from({ length: copies }, (_, i) => (
            <div key={i} className={css.rowWrap}>
              <Row items={items} copy />
            </div>
          ))}
        </div>
        <span className={css.cursor} aria-hidden="true">
          Drag
        </span>
      </div>
    </section>
  )
}
