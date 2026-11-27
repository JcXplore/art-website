import { z } from 'zod'

export const handleRegex = /^[a-z0-9_]{3,30}$/

export const signUpSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  handle: z
    .string()
    .regex(handleRegex, 'Handle must be 3-30 characters: lowercase letters, numbers or underscores'),
  displayName: z.string().trim().min(1, 'Enter a display name').max(60, 'Display name is too long'),
})

export const signInSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
})

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'The passwords don’t match', path: ['confirm'] })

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
