'use client'

import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { siteConfig } from '@/lib/config'
import { CartLink } from './CartLink'
import { SoundToggle } from './SoundToggle'
import { MobileMenu } from './MobileMenu'
import styles from './Header.module.css'

export type HeaderUser = { id: string; email: string; handle: string; displayName: string }

export function Header({
  user,
  variant,
}: {
  user: HeaderUser | null
  variant?: 'overlay' | 'solid'
}) {
  const pathname = usePathname()
  const resolved = variant ?? (pathname === '/' ? 'overlay' : 'solid')
  const [menu, setMenu] = useState<'closed' | 'open' | 'closing'>('closed')
  const open = menu === 'open'
  const trigger = useRef<HTMLButtonElement>(null)
  const closeTimer = useRef<number | undefined>(undefined)
  const panelId = useId()

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  function openMenu() {
    window.clearTimeout(closeTimer.current)
    setMenu('open')
  }

  /** Folds the panel away; `returnFocus` is false when a link is taking you elsewhere. */
  function closeMenu(returnFocus = true) {
    setMenu('closing')
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    closeTimer.current = window.setTimeout(() => setMenu('closed'), reduced ? 0 : 200)
    if (returnFocus) trigger.current?.focus()
  }

  return (
    <header className={styles.header} data-variant={resolved} data-menu={menu === 'closed' ? undefined : 'open'}>
      <nav className={styles.left} aria-label="Primary">
        <button
          ref={trigger}
          type="button"
          className={`label ${styles.link} ${styles.menu}`}
          aria-expanded={open}
          aria-controls={menu === 'closed' ? undefined : panelId}
          aria-label={open ? 'Close menu' : 'Menu'}
          onClick={() => (open ? closeMenu() : openMenu())}
        >
          <span className={styles.icon} aria-hidden="true" />
          <span aria-hidden="true">{open ? 'Close' : 'Menu'}</span>
        </button>
        <Link href="/gallery" className={`label ${styles.link} ${styles.wide}`}>
          Gallery
        </Link>
        <Link href="/artists" className={`label ${styles.link} ${styles.wide}`}>
          Artists
        </Link>
        {siteConfig.music && <SoundToggle src={siteConfig.music.src} />}
      </nav>
      <Link href="/" className={styles.name}>
        {siteConfig.name}
      </Link>
      <nav className={styles.right} aria-label="Account">
        <Link href="/upload" className={`label ${styles.link} ${styles.wide}`}>
          Upload
        </Link>
        <CartLink className={`label ${styles.link}`} />
        {user ? (
          <Link href="/account" className={`label ${styles.link} ${styles.wide}`}>
            {user.displayName}
          </Link>
        ) : (
          <Link href="/sign-in" className={`label ${styles.link} ${styles.wide}`}>
            Sign in
          </Link>
        )}
      </nav>
      {menu !== 'closed' && (
        <MobileMenu
          id={panelId}
          user={user}
          pathname={pathname}
          closing={menu === 'closing'}
          triggerRef={trigger}
          onClose={closeMenu}
        />
      )}
    </header>
  )
}
