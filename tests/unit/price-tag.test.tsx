import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { formatPrice, PriceTag } from '@/components/artwork/PriceTag'

describe('formatPrice', () => {
  it('drops decimals when whole', () => expect(formatPrice(120, 'USD')).toBe('$120'))
  it('keeps two decimals otherwise', () => expect(formatPrice(120.5, 'USD')).toBe('$120.50'))
})

describe('PriceTag', () => {
  it('for sale shows the price', () => {
    render(<PriceTag status="for_sale" price={120} currency="USD" />)
    expect(screen.getByText('$120')).toBeInTheDocument()
  })
  it('price on request', () => {
    render(<PriceTag status="price_on_request" price={null} currency="USD" />)
    expect(screen.getByText('Price on request')).toBeInTheDocument()
  })
  it('not for sale', () => {
    render(<PriceTag status="not_for_sale" price={null} currency="USD" />)
    expect(screen.getByText('Not for sale')).toBeInTheDocument()
  })
})
