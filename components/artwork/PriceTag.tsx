import type { ArtworkStatus } from '@/lib/supabase/types'

export function formatPrice(amount: number, currency: string): string {
  const whole = Number.isInteger(amount)
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amount)
}

type Props = { status: ArtworkStatus; price: number | null; currency: string; className?: string }

export function PriceTag({ status, price, currency, className }: Props) {
  let text = 'Not for sale'
  if (status === 'for_sale' && price !== null) text = formatPrice(price, currency)
  else if (status === 'price_on_request') text = 'Price on request'
  return <span className={className}>{text}</span>
}
