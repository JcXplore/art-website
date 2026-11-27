'use client'

import { useCart } from '@/lib/cart/CartProvider'
import styles from './ArtworkCard.module.css'

export function AddToCartButton({ artworkId, title }: { artworkId: string; title: string }) {
  const cart = useCart()
  const inCart = cart.has(artworkId)
  return (
    <button
      type="button"
      className={`btn ${inCart ? 'btn--outline' : 'btn--solid'} ${styles.cartBtn}`}
      aria-label={`${inCart ? 'In cart' : 'Add to cart'}: ${title}`}
      disabled={inCart}
      onClick={() => cart.add(artworkId)}
    >
      {inCart ? 'In cart' : 'Add to cart'}
    </button>
  )
}
