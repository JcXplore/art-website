'use client'

import { useEffect, useId, useRef } from 'react'
import Link from 'next/link'
import { siteConfig } from '@/lib/config'
import type { HeaderUser } from './Header'
import styles from './MobileMenu.module.css'

const FOCUSABLE = 'a[href], button:not([disabled])'

export function MobileMenu({
  user,
  triggerRef,
  onClose,
}: {
  user: HeaderUser | null
  triggerRef: React.RefObject<HTMLButtonElement | null>
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()

  useEffect(() => {
    const trigger = triggerRef.current
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    return () => {
      document.body.style.overflow = previous
      trigger?.focus()
    }
  }, [triggerRef])

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !ref.current) return
    const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || !ref.current.contains(active))) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && (active === last || !ref.current.contains(active))) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <div
      ref={ref}
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
    >
      <div className={styles.bar}>
        <span id={titleId} className="label">
          {siteConfig.name} menu
        </span>
        <button type="button" className={`label ${styles.close}`} onClick={onClose}>
          Close
        </button>
      </div>
      <nav className={styles.nav} aria-label="Menu" onClick={(e) => {
        if ((e.target as HTMLElement).closest('a')) onClose()
      }}>
        <Link href="/gallery">Gallery</Link>
        <Link href="/artists">Artists</Link>
        <Link href="/upload">Upload</Link>
        <Link href="/cart">Cart</Link>
        {user ? (
          <>
            <Link href="/account">{user.displayName}</Link>
            <form action="/auth/sign-out" method="post">
              <button type="submit">Sign out</button>
            </form>
          </>
        ) : (
          <Link href="/sign-in">Sign in</Link>
        )}
      </nav>
    </div>
  )
}
