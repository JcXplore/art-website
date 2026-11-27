'use server'

import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase/server'
import { createAdminSupabase } from '@/lib/supabase/admin'
import { safeNext, signInSchema, signUpSchema } from './schema'

export type AuthResult = { error?: string }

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
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/auth/callback?next=${encodeURIComponent(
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
