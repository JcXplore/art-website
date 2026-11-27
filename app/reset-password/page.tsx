import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ResetPasswordForm } from '@/components/PasswordForms'
import { updatePassword } from '@/lib/auth/actions'
import { getCurrentUser } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Choose a new password' }

/** Reached from the reset email (via /auth/callback, which signs the user in) or from the account. */
export default async function Page() {
  if (!(await getCurrentUser())) redirect(`/sign-in?next=${encodeURIComponent('/reset-password')}`)
  return <ResetPasswordForm action={updatePassword} />
}
