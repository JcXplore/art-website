'use server'

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase/server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { forgotPasswordSchema, resetPasswordSchema, safeNext, signInSchema, signUpSchema } from './schema'

export type AuthResult = { error?: string; notice?: string }

const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

const field = (fd: FormData, k: string) => {
  const v = fd.get(k)
  return typeof v === 'string' ? v : ''
}

export async function signUp(formData: FormData): Promise<AuthResult> {
  const parsed = signUpSchema.safeParse({
    email: field(formData, 'email'),
    password: field(formData, 'password'),
    handle: field(formData, 'handle').trim().toLowerCase(),
    displayName: field(formData, 'displayName'),
  })
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const { email, password, handle, displayName } = parsed.data

  // The signup trigger aborts on a taken handle with a generic error, so check first.
  const { data: existing } = await createAdminSupabase()
    .from('profiles')
    .select('id')
    .eq('handle', handle)
    .maybeSingle()
  if (existing) return { error: 'That handle is taken' }

  const supabase = await createServerSupabase()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { handle, display_name: displayName },
      emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(
        safeNext(field(formData, 'next')),
      )}`,
    },
  })
  if (error) {
    if (/already|registered/i.test(error.message)) return { error: 'An account with that email already exists' }
    if (/database error|handle|profiles/i.test(error.message)) return { error: 'That handle is taken' }
    return { error: 'We could not create your account. Please try again.' }
  }
  // With email confirmation on, there is no session yet.
  if (!data.session) redirect('/sign-in?check-email=1')
  redirect(safeNext(field(formData, 'next')))
}

export async function signIn(formData: FormData): Promise<AuthResult> {
  const parsed = signInSchema.safeParse({
    email: field(formData, 'email'),
    password: field(formData, 'password'),
  })
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  const supabase = await createServerSupabase()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error) return { error: 'Incorrect email or password' }
  redirect(safeNext(field(formData, 'next')))
}

const RESET_SENT = 'If that email has an account, we’ve sent a reset link.'

/**
 * Emails a password reset link. The link comes back through /auth/callback,
 * which signs the user in and sends them to /reset-password. Always answers
 * the same way, so the form never reveals which emails have accounts.
 */
export async function requestPasswordReset(formData: FormData): Promise<AuthResult> {
  const parsed = forgotPasswordSchema.safeParse({ email: field(formData, 'email') })
  if (!parsed.success) return { error: parsed.error.issues[0].message }
  try {
    const supabase = await createServerSupabase()
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent('/reset-password')}`,
    })
    if (error) console.error('password reset email failed', error.status ?? '', error.message)
  } catch (e) {
    console.error('password reset email failed', e instanceof Error ? e.message : e)
  }
  return { notice: RESET_SENT }
}

/** Sets a new password for the signed-in user (after following a reset link). */
export async function updatePassword(formData: FormData): Promise<AuthResult> {
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect(`/sign-in?next=${encodeURIComponent('/reset-password')}`)

  const parsed = resetPasswordSchema.safeParse({
    password: field(formData, 'password'),
    confirm: field(formData, 'confirm'),
  })
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    if ((error as { code?: string }).code === 'same_password') {
      return { error: 'Choose a password you haven’t used for this account before.' }
    }
    return { error: 'We couldn’t change your password. Please try again.' }
  }
  redirect('/account')
}
