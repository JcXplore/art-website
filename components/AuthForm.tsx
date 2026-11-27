'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import type { AuthResult } from '@/lib/auth/actions'

type Mode = 'sign-in' | 'sign-up'

export function AuthForm({
  mode,
  action,
  next,
  notice,
  linkError,
}: {
  mode: Mode
  action: (fd: FormData) => Promise<AuthResult>
  next: string
  notice?: string
  /** Shown until the form is submitted, e.g. when an email link failed. */
  linkError?: string
}) {
  const [state, formAction, pending] = useActionState(
    async (_prev: AuthResult & { submitted?: boolean }, fd: FormData) => ({ ...((await action(fd)) ?? {}), submitted: true }),
    {} as AuthResult & { submitted?: boolean },
  )
  const up = mode === 'sign-up'
  const other = `${up ? '/sign-in' : '/sign-up'}?next=${encodeURIComponent(next)}`

  return (
    <main className="auth">
      <h1 className="display auth__title">{up ? 'Create account' : 'Sign in'}</h1>
      {notice && <p role="status">{notice}</p>}
      <form action={formAction} className="auth__form">
        <input type="hidden" name="next" value={next} />
        {up && (
          <>
            <label className="auth__field">
              <span className="label">Display name</span>
              <input name="displayName" type="text" required maxLength={60} autoComplete="name" />
            </label>
            <label className="auth__field">
              <span className="label">Handle</span>
              <input name="handle" type="text" required minLength={3} maxLength={30} autoCapitalize="none" autoComplete="username" />
            </label>
          </>
        )}
        <label className="auth__field">
          <span className="label">Email</span>
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label className="auth__field">
          <span className="label">Password</span>
          <input
            name="password"
            type="password"
            required
            minLength={up ? 8 : undefined}
            autoComplete={up ? 'new-password' : 'current-password'}
          />
        </label>
        {(state.error || (!state.submitted && linkError)) && (
          <p role="alert" className="auth__error">
            {state.error || linkError}
          </p>
        )}
        <button className="btn btn--solid" type="submit" disabled={pending}>
          {up ? 'Create account' : 'Sign in'}
        </button>
      </form>
      {!up && (
        <p className="auth__alt">
          <Link href="/forgot-password">Forgot your password?</Link>
        </p>
      )}
      <p className="auth__alt">
        {up ? 'Already have an account? ' : 'New here? '}
        <Link href={other}>{up ? 'Sign in' : 'Create an account'}</Link>
      </p>
    </main>
  )
}
