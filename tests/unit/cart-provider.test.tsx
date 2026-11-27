import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { CartProvider, useCart } from '@/lib/cart/CartProvider'

describe('CartProvider', () => {
  it('adds once per artwork, removes and clears', () => {
    const { result } = renderHook(() => useCart(), { wrapper: CartProvider })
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
})
