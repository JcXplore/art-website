import { z } from 'zod'

export const DISPLAY_NAME_MAX = 60
export const BIO_MAX = 500
export const MAX_LINKS = 3
export const LINK_LABEL_MAX = 40
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024
export const AVATAR_SIZE = 400

export type ProfileLink = { label: string; url: string }

const linkSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, 'Give the link a label')
    .max(LINK_LABEL_MAX, `Keep the label to ${LINK_LABEL_MAX} characters or fewer`),
  url: z
    .string()
    .trim()
    .startsWith('https://', 'Links must start with https://')
    .pipe(z.url({ protocol: /^https$/, error: 'Enter a full web address, like https://example.com' })),
})

export const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Enter a display name')
    .max(DISPLAY_NAME_MAX, `Keep your name to ${DISPLAY_NAME_MAX} characters or fewer`),
  bio: z
    .string()
    .trim()
    .max(BIO_MAX, `Keep your bio to ${BIO_MAX} characters or fewer`)
    .transform((b) => (b ? b : null)),
  links: z.array(linkSchema).max(MAX_LINKS, `Add up to ${MAX_LINKS} links`),
})

export type ProfileInput = z.output<typeof profileSchema>

/** First message per field path, joined with dots (e.g. `links.1.url`). */
export function profileErrorsOf(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.map(String).join('.') : 'form'
    out[key] ??= issue.message
  }
  return out
}

/** Reads the repeated `linkLabel`/`linkUrl` inputs, skipping rows left blank. */
export function linksFromFormData(fd: FormData): ProfileLink[] {
  const labels = fd.getAll('linkLabel').map((v) => (typeof v === 'string' ? v.trim() : ''))
  const urls = fd.getAll('linkUrl').map((v) => (typeof v === 'string' ? v.trim() : ''))
  const out: ProfileLink[] = []
  for (let i = 0; i < Math.max(labels.length, urls.length); i++) {
    const label = labels[i] ?? ''
    const url = urls[i] ?? ''
    if (label || url) out.push({ label, url })
  }
  return out
}

/** Stored `links` jsonb → only well-formed https links (defensive against old data). */
export function parseStoredLinks(raw: unknown): ProfileLink[] {
  const parsed = z.array(linkSchema).safeParse(raw)
  return parsed.success ? parsed.data.slice(0, MAX_LINKS) : []
}
