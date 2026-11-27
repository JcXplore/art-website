'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import type { AuthResult } from '@/lib/auth/actions'
import { forgotPasswordSchema, resetPasswordSchema } from '@/lib/auth/schema'
import { FieldError } from '@/components/forms/FieldError'
import { useInlineValidation } from '@/components/forms/useInlineValidation'

type Action = (fd: FormData) => Promise<AuthResult>

function useAuthAction(action: Action) {
  return useActionState(async (_prev: AuthResult, fd: FormData) => (await action(fd)) ?? {}, {} as AuthResult)
}

/** Asks for an email and always answers with the same neutral notice. */
export function ForgotPasswordForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useAuthAction(action)
  const { errors, errorId, formProps, fieldProps } = useInlineValidation(forgotPasswordSchema)
  return (
    <main className="auth">
      <h1 className="display auth__title">Reset password</h1>
      <p>Enter the email you signed up with and we’ll send you a link to choose a new password.</p>
      {state.notice && <p role="status">{state.notice}</p>}
      <form action={formAction} className="auth__form" {...formProps}>
        <div className="auth__field">
          <label>
            <span className="label">Email</span>
            <input name="email" type="email" autoComplete="email" spellCheck={false} {...fieldProps('email')} />
          </label>
          <FieldError id={errorId('email')}>{errors.email}</FieldError>
        </div>
        <FieldError alert>{state.error}</FieldError>
        <button className="btn btn--solid" type="submit" disabled={pending} aria-busy={pending || undefined}>
          {pending ? 'Sending…' : 'Send reset link'}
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
  const { errors, errorId, formProps, fieldProps } = useInlineValidation(resetPasswordSchema)
  return (
    <main className="auth">
      <h1 className="display auth__title">Choose a new password</h1>
      <form action={formAction} className="auth__form" {...formProps}>
        <div className="auth__field">
          <label>
            <span className="label">New password</span>
            <input name="password" type="password" autoComplete="new-password" {...fieldProps('password')} />
          </label>
          <FieldError id={errorId('password')}>{errors.password}</FieldError>
        </div>
        <div className="auth__field">
          <label>
            <span className="label">Confirm new password</span>
            <input name="confirm" type="password" autoComplete="new-password" {...fieldProps('confirm')} />
          </label>
          <FieldError id={errorId('confirm')}>{errors.confirm}</FieldError>
        </div>
        <FieldError alert>{state.error}</FieldError>
        <button className="btn btn--solid" type="submit" disabled={pending} aria-busy={pending || undefined}>
          {pending ? 'Saving…' : 'Change password'}
        </button>
      </form>
    </main>
  )
}
