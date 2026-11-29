'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import styles from './SoundToggle.module.css'

const KEY = 'genesis:sound'
const VOLUME = 0.45
const FADE_IN_MS = 1400
const FADE_OUT_MS = 500

function remember(value: 'on' | 'off') {
  try {
    localStorage.setItem(KEY, value)
  } catch {
    // Storage can be unavailable (private mode); the toggle still works for this visit.
  }
}

function recall(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/**
 * Background music on/off. Off by default (browsers block sound until the
 * visitor interacts, and quiet is kinder). Fades in and out instead of
 * cutting. The choice is remembered: if it was left on, the music resumes on
 * the visitor's first click or key press. Lives in the header, which stays
 * mounted across pages, so the music carries on while browsing.
 */
export function SoundToggle({ src, className = '' }: { src: string; className?: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const fade = useRef<number | undefined>(undefined)
  const [on, setOn] = useState(false)

  const rampTo = useCallback((target: number, ms: number, done?: () => void) => {
    const el = audio.current
    if (!el) return
    window.clearInterval(fade.current)
    const from = el.volume
    const start = performance.now()
    fade.current = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - start) / ms)
      el.volume = from + (target - from) * t
      if (t >= 1) {
        window.clearInterval(fade.current)
        done?.()
      }
    }, 30)
  }, [])

  const start = useCallback(() => {
    const el = audio.current
    if (!el) return
    el.volume = 0
    setOn(true)
    remember('on')
    el.play()
      ?.then(() => rampTo(VOLUME, FADE_IN_MS))
      .catch(() => {
        // Blocked or failed to load: show it as off rather than lie.
        setOn(false)
      })
  }, [rampTo])

  const stop = useCallback(() => {
    setOn(false)
    remember('off')
    rampTo(0, FADE_OUT_MS, () => audio.current?.pause())
  }, [rampTo])

  // Left on last time? Resume on the first interaction (autoplay with sound is blocked).
  useEffect(() => {
    if (recall() !== 'on') return
    const resume = () => start()
    const opts = { once: true, capture: true } as const
    window.addEventListener('pointerdown', resume, opts)
    window.addEventListener('keydown', resume, opts)
    return () => {
      window.removeEventListener('pointerdown', resume, opts)
      window.removeEventListener('keydown', resume, opts)
    }
  }, [start])

  useEffect(() => () => window.clearInterval(fade.current), [])

  return (
    <>
      <button
        type="button"
        className={`${styles.toggle} ${className}`}
        aria-pressed={on}
        aria-label={on ? 'Pause music' : 'Play music'}
        title={on ? 'Pause music' : 'Play music'}
        data-on={on || undefined}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        onClick={() => (on ? stop() : start())}
      >
        <span className={styles.bars} aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </span>
      </button>
      <audio ref={audio} src={src} loop preload="none" />
    </>
  )
}
