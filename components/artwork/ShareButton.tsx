'use client'

import { useState } from 'react'
import { shareTargets } from '@/lib/share/targets'
import { usePopover } from './usePopover'
import styles from './ArtworkCard.module.css'

type Props = { artworkId: string; title: string; imageUrl: string }

export function ShareButton({ artworkId, title, imageUrl }: Props) {
  const pop = usePopover<HTMLDivElement>()
  const [copied, setCopied] = useState(false)

  const pageUrl = () => `${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/artwork/${artworkId}`

  // Desktop browsers (e.g. Chrome on Windows, Safari on macOS) also have
  // navigator.share, but their sheet is clunky with a mouse; use our menu there.
  const nativeShare = () =>
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches

  async function onClick() {
    if (nativeShare()) {
      try {
        await navigator.share({ title, url: pageUrl() })
      } catch {
        // User dismissed the share sheet.
      }
      return
    }
    setCopied(false)
    pop.setOpen(!pop.open)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(pageUrl())
      setCopied(true)
    } catch {
      // Clipboard unavailable; the links above still work.
    }
  }

  return (
    <div className={styles.popAnchor} ref={pop.ref}>
      <button type="button" className={styles.action} aria-label={`Share ${title}`} aria-expanded={pop.open} onClick={onClick}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6" />
        </svg>
      </button>
      {pop.open && (
        <div className={styles.popover} role="group" aria-label={`Share ${title}`}>
          <ul className={styles.shareList}>
            {shareTargets(pageUrl(), title, imageUrl).map((t) => (
              <li key={t.id}>
                <a href={t.href} target="_blank" rel="noopener noreferrer" className={styles.shareLink}>
                  {t.label}
                </a>
              </li>
            ))}
            <li>
              <button type="button" className={styles.shareLink} onClick={copy}>
                {copied ? 'Link copied' : 'Copy link'}
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  )
}
