import { describe, it, expect } from 'vitest'
import { parsePage } from '@/lib/pagination'

describe('parsePage', () => {
  it.each([
    [undefined, 1],
    ['', 1],
    ['0', 1],
    ['-2', 1],
    ['1.5', 1],
    ['abc', 1],
    ['3', 3],
    [['4', '5'], 4],
  ] as const)('%j → %d', (raw, page) => {
    expect(parsePage(raw as string | string[] | undefined)).toBe(page)
  })
})
