'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { siteConfig } from '@/lib/config'
import { CartLink } from './CartLink'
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
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  return (
    <header className={styles.header} data-variant={resolved}>
      <nav className={styles.left} aria-label="Primary">
        <button
          ref={trigger}
          type="button"
          className={`label ${styles.link} ${styles.menu}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <span aria-hidden="true">● </span>Menu
        </button>
        <Link href="/gallery" className={`label ${styles.link} ${styles.wide}`}>
          Gallery
        </Link>
        <Link href="/artists" className={`label ${styles.link} ${styles.wide}`}>
          Artists
        </Link>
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
      {open && <MobileMenu user={user} triggerRef={trigger} onClose={() => setOpen(false)} />}
    </header>
  )
}
