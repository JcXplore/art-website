'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toggleLike } from '@/lib/likes/actions'
import { usePopover } from './usePopover'
import styles from './ArtworkCard.module.css'

type Props = { artworkId: string; title: string; initialLiked: boolean; initialCount: number }

export function LikeButton({ artworkId, title, initialLiked, initialCount }: Props) {
  const [liked, setLiked] = useState(initialLiked)
  const [count, setCount] = useState(initialCount)
  const [pending, startTransition] = useTransition()
  const prompt = usePopover<HTMLDivElement>()
  const pathname = usePathname()

  function onClick() {
    if (pending) return
    const prev = { liked, count }
    setLiked(!liked)
    setCount(count + (liked ? -1 : 1))
    startTransition(async () => {
      try {
        const res = await toggleLike(artworkId)
        if (res.ok) {
          setLiked(res.liked)
          setCount(res.count)
        } else {
          setLiked(prev.liked)
          setCount(prev.count)
          prompt.setOpen(true)
        }
      } catch {
        setLiked(prev.liked)
        setCount(prev.count)
      }
    })
  }

  return (
    <div className={styles.popAnchor} ref={prompt.ref}>
      <button type="button" className={styles.action} aria-pressed={liked} aria-label={`Like ${title}, ${count}`} onClick={onClick}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5">
          <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z" />
        </svg>
        <span>{count}</span>
      </button>
      {prompt.open && (
        <div className={styles.popover} role="status">
          <p>Sign in to like this piece</p>
          <Link href={`/sign-in?next=${encodeURIComponent(pathname)}`} className="btn btn--solid">
            Sign in
          </Link>
        </div>
      )}
    </div>
  )
}
