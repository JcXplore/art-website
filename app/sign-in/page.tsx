import { AuthForm } from '@/components/AuthForm'
import { signIn } from '@/lib/auth/actions'
import { safeNext } from '@/lib/auth/schema'

const CALLBACK_ERROR =
  'That link didn’t work — it may have expired or been opened in a different browser. Please sign in, or sign up again to get a new link.'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; 'check-email'?: string; error?: string }>
}) {
  const sp = await searchParams
  return (
    <AuthForm
      mode="sign-in"
      action={signIn}
      next={safeNext(sp.next)}
      notice={sp['check-email'] ? 'Check your email to confirm your account, then sign in.' : undefined}
      linkError={sp.error === 'callback' ? CALLBACK_ERROR : undefined}
    />
  )
}
