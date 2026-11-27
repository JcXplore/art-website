import type { Metadata } from 'next'
import { ForgotPasswordForm } from '@/components/PasswordForms'
import { requestPasswordReset } from '@/lib/auth/actions'

export const metadata: Metadata = { title: 'Reset password' }

export default function Page() {
  return <ForgotPasswordForm action={requestPasswordReset} />
}
