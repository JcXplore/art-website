'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { useCart } from '@/lib/cart/CartProvider'
import type { HeaderUser } from './Header'
import styles from './MobileMenu.module.css'

const FOCUSABLE = 'a[href], button:not([disabled])'

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/artists', label: 'Artists' },
  { href: '/upload', label: 'Upload' },
  { href: '/cart', label: 'Cart' },
]

function isCurrent(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * The site menu: a panel that unfolds from the header, over a dimmed page.
 * The header's Menu button stays in place and becomes Close, so you leave the
 * way you came in; Escape, the dimmed page and any link close it too.
 */
export function MobileMenu({
  id,
  user,
  pathname,
  closing,
  triggerRef,
  onClose,
}: {
  id: string
  user: HeaderUser | null
  pathname: string
  closing: boolean
  triggerRef: React.RefObject<HTMLButtonElement | null>
  onClose: (returnFocus?: boolean) => void
}) {
  const ref = useRef<HTMLElement>(null)
  const { count } = useCart()

  // Lock the page behind the menu and start keyboard users on the first link.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  useEffect(() => {
    if (closing) document.body.style.overflow = ''
  }, [closing])

  // Escape closes; Tab cycles through the menu and its Close button only.
  useEffect(() => {
    if (closing) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      const trigger = triggerRef.current
      if (e.key !== 'Tab' || !ref.current || !trigger) return
      const cycle = [trigger, ...Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE))]
      const at = cycle.indexOf(document.activeElement as HTMLElement)
      const nextIndex = at === -1 ? 1 : (at + (e.shiftKey ? -1 : 1) + cycle.length) % cycle.length
      e.preventDefault()
      cycle[nextIndex].focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [closing, onClose, triggerRef])

  const state = closing ? 'closing' : 'open'

  return (
    <>
      <div className={styles.backdrop} data-state={state} data-testid="menu-backdrop" onClick={() => onClose()} />
      <nav
        ref={ref}
        id={id}
        className={styles.panel}
        data-state={state}
        aria-label="Menu"
        aria-hidden={closing || undefined}
        inert={closing}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a')) onClose(false)
        }}
      >
        <ul className={styles.links}>
          {LINKS.map(({ href, label }) => {
            const current = isCurrent(pathname, href)
            return (
              <li key={href}>
                <Link href={href} aria-current={current ? 'page' : undefined}>
                  <span className={styles.dot} aria-hidden="true" />
                  {label}
                  {href === '/cart' && count > 0 && <span className={styles.count}>{count}</span>}
                </Link>
              </li>
            )
          })}
        </ul>
        <div className={styles.account}>
          {user ? (
            <>
              <Link href="/account" className="label">
                {user.displayName}
              </Link>
              <Link href="/account/liked" className="label">
                Liked
              </Link>
              <form action="/auth/sign-out" method="post">
                <button type="submit" className="label">
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/sign-in" className="label">
                Sign in
              </Link>
              <Link href="/sign-up" className="label">
                Create account
              </Link>
            </>
          )}
        </div>
      </nav>
    </>
  )
}
