'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { addCartItem, getCartIds, mergeCart, removeCartItem } from './actions'
import { addId, CART_STORAGE_KEY, removeId, sanitizeIds } from './cart'

export type CartApi = {
  ids: string[]
  add(id: string): void
  remove(id: string): void
  has(id: string): boolean
  count: number
  clear(): void
  /** False until the stored cart has been read (avoids flashing an empty cart). */
  ready: boolean
}

const CartContext = createContext<CartApi | null>(null)

function readLocal(): string[] {
  try {
    return sanitizeIds(JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '[]'))
  } catch {
    return []
  }
}

function writeLocal(ids: string[]) {
  try {
    if (ids.length === 0) localStorage.removeItem(CART_STORAGE_KEY)
    else localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Storage blocked: the cart stays in memory for this page view.
  }
}

/**
 * Signed out: the cart lives in localStorage (`cart:v1`), with in-memory fallback.
 * Signed in: it lives in cart_items via server actions; a local cart is merged in once.
 */
export function CartProvider({ children, userId = null }: { children: React.ReactNode; userId?: string | null }) {
  const [ids, setIds] = useState<string[]>([])
  const [ready, setReady] = useState(false)
  const idsRef = useRef<string[]>([])
  const userRef = useRef(userId)
  userRef.current = userId

  const set = useCallback((next: string[]) => {
    idsRef.current = next
    setIds(next)
  }, [])

  useEffect(() => {
    let cancelled = false
    async function load() {
      const local = readLocal()
      if (!userId) {
        set(local)
        setReady(true)
        return
      }
      try {
        const remote = local.length > 0 ? await mergeCart(local) : await getCartIds()
        if (cancelled) return
        if (local.length > 0) writeLocal([])
        set(remote)
      } catch {
        // Server unreachable: keep showing what is stored locally.
        if (!cancelled) set(local)
      }
      if (!cancelled) setReady(true)
    }
    setReady(false)
    void load()
    return () => {
      cancelled = true
    }
  }, [userId, set])

  const sync = useCallback(
    (next: string[], call: () => Promise<string[]>) => {
      set(next)
      if (!userRef.current) {
        writeLocal(next)
        return
      }
      call()
        .then((serverIds) => set(serverIds))
        .catch(() => {
          // Leave the optimistic state; the next page load re-syncs from the server.
        })
    },
    [set],
  )

  const add = useCallback(
    (id: string) => {
      if (idsRef.current.includes(id)) return
      sync(addId(idsRef.current, id), () => addCartItem(id))
    },
    [sync],
  )
  const remove = useCallback(
    (id: string) => {
      if (!idsRef.current.includes(id)) return
      sync(removeId(idsRef.current, id), () => removeCartItem(id))
    },
    [sync],
  )
  const clear = useCallback(() => {
    const current = idsRef.current
    sync([], async () => {
      for (const id of current) await removeCartItem(id)
      return []
    })
  }, [sync])

  const value = useMemo<CartApi>(
    () => ({ ids, ready, add, remove, clear, has: (id) => ids.includes(id), count: ids.length }),
    [ids, ready, add, remove, clear],
  )
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartApi {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>')
  return ctx
}
