'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArtworkImage } from '@/components/artwork/ArtworkImage'
import { formatPrice, PriceTag } from '@/components/artwork/PriceTag'
import { cartTotal, reconcile } from '@/lib/cart/cart'
import { getCartCards, joinCheckoutWaitlist } from '@/lib/cart/actions'
import { useCart } from '@/lib/cart/CartProvider'
import { siteConfig } from '@/lib/config'
import type { ArtworkCard } from '@/lib/supabase/types'
import styles from './CartView.module.css'

type WaitlistStatus = 'idle' | 'sending' | 'done' | 'invalid'

export function CartView() {
  const cart = useCart()
  const [cards, setCards] = useState<Map<string, ArtworkCard>>(new Map())
  const [resolved, setResolved] = useState<Set<string>>(new Set())
  const requested = useRef<Set<string>>(new Set())
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<WaitlistStatus>('idle')

  const ids = cart.ids
  useEffect(() => {
    const need = ids.filter((id) => !requested.current.has(id))
    if (need.length === 0) return
    need.forEach((id) => requested.current.add(id))
    getCartCards(need)
      .then((found) => {
        const { items, missing } = reconcile(need, found)
        setCards((prev) => new Map([...prev, ...items.map((c) => [c.id, c] as const)]))
        setResolved((prev) => new Set([...prev, ...need]))
        missing.forEach((id) => cart.remove(id))
      })
      .catch(() => {
        // Let a later render retry.
        need.forEach((id) => requested.current.delete(id))
      })
  }, [ids, cart])

  const items = ids.flatMap((id) => cards.get(id) ?? [])
  const loading = cart.ready === false || ids.some((id) => !resolved.has(id))

  if (loading && items.length === 0) {
    return (
      <p className={styles.note} role="status">
        Loading your cart…
      </p>
    )
  }
  if (items.length === 0) {
    return (
      <div className={styles.empty}>
        <p>Your cart is empty</p>
        <Link href="/gallery" className="btn btn--outline">
          Gallery
        </Link>
      </div>
    )
  }

  const total = cartTotal(items)
  const currency = items[0].currency || siteConfig.currency

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const email = String(new FormData(e.currentTarget).get('email') ?? '')
    setStatus('sending')
    const res = await joinCheckoutWaitlist(email)
    setStatus(res.ok ? 'done' : 'invalid')
  }

  return (
    <div className={styles.layout}>
      <ul className={styles.list}>
        {items.map((a) => (
          <li key={a.id} className={styles.row}>
            <Link href={`/artwork/${a.id}`} className={styles.thumb}>
              <ArtworkImage src={a.thumbUrl} alt={a.title} width={a.width} height={a.height} sizes="96px" />
            </Link>
            <div className={styles.info}>
              <Link href={`/artwork/${a.id}`} className={styles.name}>
                {a.title}
              </Link>
              <span className={styles.artist}>{a.artistName}</span>
              <PriceTag status={a.status} price={a.price} currency={a.currency} className={styles.price} />
            </div>
            <button
              type="button"
              className={`btn btn--outline ${styles.remove}`}
              aria-label={`Remove ${a.title}`}
              onClick={() => cart.remove(a.id)}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>

      <section className={styles.summary} aria-label="Order summary">
        <p className={styles.total}>
          <span className="label">Total</span>
          <span data-testid="cart-total">{formatPrice(total, currency)}</span>
        </p>
        <button
          type="button"
          className={`btn btn--solid ${styles.checkout}`}
          aria-disabled="true"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          Checkout coming soon
        </button>
        {open && (
          <form onSubmit={onSubmit} className={styles.waitlist} noValidate>
            <label htmlFor="waitlist-email" className="label">
              Tell me when buying opens
            </label>
            <div className={styles.waitlistRow}>
              <input
                id="waitlist-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                className={styles.input}
                aria-describedby="waitlist-msg"
              />
              <button type="submit" className="btn btn--outline" disabled={status === 'sending'}>
                Notify me
              </button>
            </div>
            <div id="waitlist-msg">
              {status === 'done' && <p role="status">Thank you — we&rsquo;ll let you know when buying opens.</p>}
              {status === 'invalid' && <p role="alert">Please enter a valid email address.</p>}
            </div>
          </form>
        )}
      </section>
    </div>
  )
}
