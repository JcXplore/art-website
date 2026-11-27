import { z } from 'zod'

export const handleRegex = /^[a-z0-9_]{3,30}$/

// Messages name the problem and how to fix it. The same schemas run in the
// browser (inline validation) and on the server (the source of truth).
const email = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .email('That email doesn’t look right — check for a typo.')

const newPassword = z.string().min(1, 'Choose a password.').min(8, 'Use at least 8 characters.')

export const signUpSchema = z.object({
  email,
  password: newPassword,
  handle: z
    .string()
    .min(1, 'Choose a handle — it becomes your profile address.')
    .regex(handleRegex, 'Use 3–30 lowercase letters, numbers or underscores.'),
  displayName: z
    .string()
    .trim()
    .min(1, 'Enter the name to show on your work.')
    .max(60, 'Keep it to 60 characters or fewer.'),
})

export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
})

export const forgotPasswordSchema = z.object({ email })

export const resetPasswordSchema = z
  .object({
    password: newPassword,
    confirm: z.string().min(1, 'Type the new password again.'),
  })
  .refine((v) => v.password === v.confirm, { message: 'The passwords don’t match.', path: ['confirm'] })

/** Handles are stored lowercase; accept "Jane_Doe" by normalising before validating. */
export function normalizeSignUp<T extends { handle?: unknown }>(values: T): T {
  return typeof values.handle === 'string' ? { ...values, handle: values.handle.trim().toLowerCase() } : values
}

export type SignUpInput = z.infer<typeof signUpSchema>

/**
 * Only same-site relative paths are allowed as post-auth redirect targets.
 * Browsers strip tabs/newlines and treat `\` as `/`, so "/\t/evil.com" would
 * become "//evil.com"; reject control characters and backslashes outright,
 * then make sure the path really resolves to our own origin.
 */
export function safeNext(next: unknown): string {
  if (typeof next !== 'string') return '/'
  if (!next.startsWith('/') || /[\x00-\x1f\x7f\\]/.test(next)) return '/'
  try {
    if (new URL(next, 'http://x').origin !== 'http://x') return '/'
  } catch {
    return '/'
  }
  return next
}
