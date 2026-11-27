'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'

export type CartApi = {
  ids: string[]
  add(id: string): void
  remove(id: string): void
  has(id: string): boolean
  count: number
  clear(): void
}

const CartContext = createContext<CartApi | null>(null)

// In-memory for now; Task 8 swaps the internals for localStorage + server sync.
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [ids, setIds] = useState<string[]>([])
  const add = useCallback((id: string) => setIds((c) => (c.includes(id) ? c : [...c, id])), [])
  const remove = useCallback((id: string) => setIds((c) => c.filter((x) => x !== id)), [])
  const clear = useCallback(() => setIds([]), [])
  const value = useMemo<CartApi>(
    () => ({ ids, add, remove, clear, has: (id) => ids.includes(id), count: ids.length }),
    [ids, add, remove, clear],
  )
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>')
  return ctx
}
