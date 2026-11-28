'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { siteConfig } from '@/lib/config'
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
 * The full-screen site menu. The header stays on top and its Menu button, in
 * the same place, becomes Close, so you leave the way you came in; Escape and
 * any link close it too. Huge words rise in over the painting's two hands,
 * with contact details and your account along the bottom.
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
        <div className={styles.art} aria-hidden="true">
          <Image src="/images/creation-of-adam-hands.jpg" alt="" fill sizes="100vw" className={styles.artImage} />
        </div>
        <ul className={styles.links}>
          {LINKS.map(({ href, label }, i) => {
            const current = isCurrent(pathname, href)
            return (
              <li key={href} style={{ '--i': i } as React.CSSProperties}>
                <Link href={href} aria-current={current ? 'page' : undefined}>
                  <span className={styles.dot} aria-hidden="true" />
                  {label}
                  {href === '/cart' && count > 0 && <sup className={styles.count}>{count}</sup>}
                </Link>
              </li>
            )
          })}
        </ul>
        <div className={styles.footer}>
          <div className={styles.column}>
            <span className="label">E-mail</span>
            <a href={`mailto:${siteConfig.contactEmail}`}>{siteConfig.contactEmail}</a>
          </div>
          <div className={styles.column}>
            <span className="label">Social</span>
            <span className={styles.row}>
              <a href={siteConfig.social.instagram} target="_blank" rel="noopener noreferrer">
                Instagram
              </a>
              <a href={siteConfig.social.whatsapp} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
            </span>
          </div>
          <div className={`${styles.column} ${styles.account}`}>
            <span className="label">{user ? 'Your account' : 'Account'}</span>
            <span className={styles.row}>
              {user ? (
                <>
                  <Link href="/account">{user.displayName}</Link>
                  <Link href="/account/liked">Liked</Link>
                  <form action="/auth/sign-out" method="post">
                    <button type="submit">Sign out</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/sign-in">Sign in</Link>
                  <Link href="/sign-up">Create account</Link>
                </>
              )}
            </span>
          </div>
        </div>
      </nav>
    </>
  )
}
