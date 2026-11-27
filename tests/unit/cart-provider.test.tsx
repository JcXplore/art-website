import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'

const { getCartIds, addCartItem, removeCartItem, mergeCart } = vi.hoisted(() => ({
  getCartIds: vi.fn(),
  addCartItem: vi.fn(),
  removeCartItem: vi.fn(),
  mergeCart: vi.fn(),
}))
vi.mock('@/lib/cart/actions', () => ({ getCartIds, addCartItem, removeCartItem, mergeCart }))

import { CartProvider, useCart } from '@/lib/cart/CartProvider'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'
const C = '33333333-3333-4333-8333-333333333333'

const signedOut = ({ children }: { children: React.ReactNode }) => <CartProvider userId={null}>{children}</CartProvider>
const signedIn = ({ children }: { children: React.ReactNode }) => <CartProvider userId="u1">{children}</CartProvider>

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
})
afterEach(() => vi.restoreAllMocks())

describe('CartProvider signed out', () => {
  it('adds once per artwork, removes and clears', () => {
    const { result } = renderHook(() => useCart(), { wrapper: signedOut })
    act(() => {
      result.current.add('a')
      result.current.add('a')
      result.current.add('b')
    })
    expect(result.current.ids).toEqual(['a', 'b'])
    expect(result.current.count).toBe(2)
    expect(result.current.has('a')).toBe(true)
    act(() => result.current.remove('a'))
    expect(result.current.has('a')).toBe(false)
    act(() => result.current.clear())
    expect(result.current.count).toBe(0)
  })

  it('persists to localStorage cart:v1 and restores on mount', async () => {
    const first = renderHook(() => useCart(), { wrapper: signedOut })
    act(() => first.result.current.add(A))
    expect(JSON.parse(localStorage.getItem('cart:v1')!)).toEqual([A])
    first.unmount()
    const second = renderHook(() => useCart(), { wrapper: signedOut })
    await waitFor(() => expect(second.result.current.ids).toEqual([A]))
    expect(second.result.current.ready).toBe(true)
  })

  it('ignores a corrupt stored cart', async () => {
    localStorage.setItem('cart:v1', '{not json')
    const { result } = renderHook(() => useCart(), { wrapper: signedOut })
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.ids).toEqual([])
  })

  it('falls back to in-memory when localStorage throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { result } = renderHook(() => useCart(), { wrapper: signedOut })
    await waitFor(() => expect(result.current.ready).toBe(true))
    act(() => result.current.add(A))
    expect(result.current.ids).toEqual([A])
  })
})

describe('CartProvider signed in', () => {
  it('loads the server cart when there is no local cart', async () => {
    getCartIds.mockResolvedValue([A])
    const { result } = renderHook(() => useCart(), { wrapper: signedIn })
    await waitFor(() => expect(result.current.ids).toEqual([A]))
    expect(mergeCart).not.toHaveBeenCalled()
  })

  it('merges a non-empty local cart on first render, then clears localStorage', async () => {
    localStorage.setItem('cart:v1', JSON.stringify([B, C]))
    mergeCart.mockResolvedValue([A, B, C])
    const { result } = renderHook(() => useCart(), { wrapper: signedIn })
    await waitFor(() => expect(result.current.ids).toEqual([A, B, C]))
    expect(mergeCart).toHaveBeenCalledWith([B, C])
    expect(localStorage.getItem('cart:v1')).toBeNull()
  })

  it('keeps the local cart if the merge fails', async () => {
    localStorage.setItem('cart:v1', JSON.stringify([B]))
    mergeCart.mockRejectedValue(new Error('down'))
    const { result } = renderHook(() => useCart(), { wrapper: signedIn })
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(localStorage.getItem('cart:v1')).toBe(JSON.stringify([B]))
    expect(result.current.ids).toEqual([B])
  })

  it('add and remove call the server actions and adopt the server result', async () => {
    getCartIds.mockResolvedValue([])
    addCartItem.mockResolvedValue([A])
    removeCartItem.mockResolvedValue([])
    const { result } = renderHook(() => useCart(), { wrapper: signedIn })
    await waitFor(() => expect(result.current.ready).toBe(true))
    act(() => result.current.add(A))
    expect(result.current.ids).toEqual([A])
    await waitFor(() => expect(addCartItem).toHaveBeenCalledWith(A))
    act(() => result.current.remove(A))
    expect(result.current.ids).toEqual([])
    await waitFor(() => expect(removeCartItem).toHaveBeenCalledWith(A))
  })

  it('drops an optimistic add the server refused', async () => {
    getCartIds.mockResolvedValue([])
    addCartItem.mockResolvedValue([])
    const { result } = renderHook(() => useCart(), { wrapper: signedIn })
    await waitFor(() => expect(result.current.ready).toBe(true))
    act(() => result.current.add(A))
    await waitFor(() => expect(result.current.ids).toEqual([]))
  })
})
