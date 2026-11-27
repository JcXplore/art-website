import type { Metadata } from 'next'
import { CartView } from './CartView'

export const metadata: Metadata = { title: 'Cart' }

export default function CartPage() {
  return (
    <main className="cart">
      <h1 className="display cart__title">Cart</h1>
      <CartView />
    </main>
  )
}
