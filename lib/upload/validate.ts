import { z } from 'zod'
import { siteConfig } from '@/lib/config'
import { MEDIUMS, STYLES } from '@/lib/taxonomy'

export const ACCEPTED_TYPES = ['image/jpeg', 'image/png'] as const
export type AcceptedType = (typeof ACCEPTED_TYPES)[number]

export type FileMetaResult = { ok: true } | { ok: false; error: 'unsupported_type' | 'too_large' }

/** Shared client/server check of what the browser tells us about a file. */
export function validateFileMeta(meta: { type: string; size: number }): FileMetaResult {
  if (!(ACCEPTED_TYPES as readonly string[]).includes(meta.type) || !(meta.size > 0)) {
    return { ok: false, error: 'unsupported_type' }
  }
  if (meta.size > siteConfig.uploadMaxBytes) return { ok: false, error: 'too_large' }
  return { ok: true }
}

const mediumValues = MEDIUMS.map((m) => m.value) as [(typeof MEDIUMS)[number]['value'], ...(typeof MEDIUMS)[number]['value'][]]
const styleValues = STYLES.map((s) => s.value) as [(typeof STYLES)[number]['value'], ...(typeof STYLES)[number]['value'][]]

export const PRICE_MIN = 1
export const PRICE_MAX = 1_000_000

function toPrice(v: unknown): number | undefined {
  if (typeof v === 'number') return v
  if (typeof v === 'string' && v.trim() !== '') return Number(v.trim())
  return undefined
}

const hasAtMostTwoDecimals = (n: number) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6

export const artworkFieldsSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Give your artwork a title')
      .max(120, 'Keep the title to 120 characters or fewer'),
    description: z
      .string()
      .trim()
      .max(2000, 'Keep the description to 2000 characters or fewer')
      .optional()
      .nullable(),
    medium: z.enum(mediumValues, { error: 'Choose a medium' }),
    styles: z
      .array(z.enum(styleValues, { error: 'Choose styles from the list' }))
      .max(siteConfig.maxStyles, `Choose up to ${siteConfig.maxStyles} styles`)
      .refine((s) => new Set(s).size === s.length, 'Each style can only be chosen once')
      .default([]),
    status: z.enum(['for_sale', 'price_on_request', 'not_for_sale'], { error: 'Choose a status' }),
    price: z.unknown().optional(),
    watermark: z.enum(['none', 'corner'], { error: 'Choose a watermark option' }),
  })
  .superRefine((v, ctx) => {
    if (v.status !== 'for_sale') return
    const p = toPrice(v.price)
    if (p === undefined) {
      ctx.addIssue({ code: 'custom', path: ['price'], message: 'Set a price for work that is for sale' })
    } else if (!Number.isFinite(p) || p < PRICE_MIN || p > PRICE_MAX) {
      ctx.addIssue({ code: 'custom', path: ['price'], message: 'Price must be between $1 and $1,000,000' })
    } else if (!hasAtMostTwoDecimals(p)) {
      ctx.addIssue({ code: 'custom', path: ['price'], message: 'Price can have at most 2 decimal places' })
    }
  }, {
    // Also check the price when other fields are invalid, so every error shows at once.
    when: ({ value }) => typeof value === 'object' && value !== null,
  })
  .transform((v) => ({
    ...v,
    description: v.description ? v.description : null,
    price: v.status === 'for_sale' ? (toPrice(v.price) as number) : null,
  }))

export type ArtworkFields = z.output<typeof artworkFieldsSchema>

/** First message per top-level field, for showing next to inputs. */
export function fieldErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form')
    out[key] ??= issue.message
  }
  return out
}
