import { z } from 'zod'

export const REPORT_REASONS = [
  { value: 'copyright', label: 'Copyright' },
  { value: 'offensive', label: 'Offensive' },
  { value: 'spam', label: 'Spam' },
  { value: 'other', label: 'Other' },
] as const

export const reportSchema = z.object({
  artworkId: z.string().uuid(),
  reason: z.enum(['copyright', 'offensive', 'spam', 'other']),
  note: z.string().trim().max(1000).optional(),
})

export type ReportInput = z.input<typeof reportSchema>
