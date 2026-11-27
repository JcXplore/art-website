'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import type { AuthResult } from '@/lib/auth/actions'

type Action = (fd: FormData) => Promise<AuthResult>

function useAuthAction(action: Action) {
  return useActionState(async (_prev: AuthResult, fd: FormData) => (await action(fd)) ?? {}, {} as AuthResult)
}

function ErrorLine({ error }: { error?: string }) {
  return error ? (
    <p role="alert" className="auth__error">
      {error}
    </p>
  ) : null
}

/** Asks for an email and always answers with the same neutral notice. */
export function ForgotPasswordForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useAuthAction(action)
  return (
    <main className="auth">
      <h1 className="display auth__title">Reset password</h1>
      <p>Enter the email you signed up with and we’ll send you a link to choose a new password.</p>
      {state.notice && <p role="status">{state.notice}</p>}
      <form action={formAction} className="auth__form">
        <label className="auth__field">
          <span className="label">Email</span>
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <ErrorLine error={state.error} />
        <button className="btn btn--solid" type="submit" disabled={pending}>
          Send reset link
        </button>
      </form>
      <p className="auth__alt">
        Remembered it? <Link href="/sign-in">Sign in</Link>
      </p>
    </main>
  )
}

/** New password + confirmation for the signed-in user. */
export function ResetPasswordForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useAuthAction(action)
  return (
    <main className="auth">
      <h1 className="display auth__title">Choose a new password</h1>
      <form action={formAction} className="auth__form">
        <label className="auth__field">
          <span className="label">New password</span>
          <input name="password" type="password" required minLength={8} autoComplete="new-password" />
        </label>
        <label className="auth__field">
          <span className="label">Confirm new password</span>
          <input name="confirm" type="password" required minLength={8} autoComplete="new-password" />
        </label>
        <ErrorLine error={state.error} />
        <button className="btn btn--solid" type="submit" disabled={pending}>
          Change password
        </button>
      </form>
    </main>
  )
}
