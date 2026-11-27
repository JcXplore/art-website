import { AuthForm } from '@/components/AuthForm'
import { signIn } from '@/lib/auth/actions'
import { safeNext } from '@/lib/auth/schema'

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; 'check-email'?: string }> }) {
  const sp = await searchParams
  return (
    <AuthForm
      mode="sign-in"
      action={signIn}
      next={safeNext(sp.next)}
      notice={sp['check-email'] ? 'Check your email to confirm your account, then sign in.' : undefined}
    />
  )
}
