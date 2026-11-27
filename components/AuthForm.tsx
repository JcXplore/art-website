'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import type { AuthResult } from '@/lib/auth/actions'
import { normalizeSignUp, signInSchema, signUpSchema } from '@/lib/auth/schema'
import { FieldError } from '@/components/forms/FieldError'
import { useInlineValidation } from '@/components/forms/useInlineValidation'

type Mode = 'sign-in' | 'sign-up'

const keep = <T,>(v: T) => v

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
  const { errors, errorId, formProps, fieldProps } = useInlineValidation(
    up ? signUpSchema : signInSchema,
    up ? normalizeSignUp : keep,
  )
  const other = `${up ? '/sign-in' : '/sign-up'}?next=${encodeURIComponent(next)}`
  const formError = state.error || (!state.submitted && linkError)

  return (
    <main className="auth">
      <h1 className="display auth__title">{up ? 'Create account' : 'Sign in'}</h1>
      {notice && <p role="status">{notice}</p>}
      <form action={formAction} className="auth__form" {...formProps}>
        <input type="hidden" name="next" value={next} />
        {up && (
          <>
            <div className="auth__field">
              <label>
                <span className="label">Display name</span>
                <input name="displayName" type="text" maxLength={60} autoComplete="name" {...fieldProps('displayName')} />
              </label>
              <FieldError id={errorId('displayName')}>{errors.displayName}</FieldError>
            </div>
            <div className="auth__field">
              <label>
                <span className="label">Handle</span>
                <input
                  name="handle"
                  type="text"
                  maxLength={30}
                  autoCapitalize="none"
                  autoComplete="username"
                  spellCheck={false}
                  {...fieldProps('handle')}
                />
              </label>
              <FieldError id={errorId('handle')}>{errors.handle}</FieldError>
            </div>
          </>
        )}
        <div className="auth__field">
          <label>
            <span className="label">Email</span>
            <input name="email" type="email" autoComplete="email" spellCheck={false} {...fieldProps('email')} />
          </label>
          <FieldError id={errorId('email')}>{errors.email}</FieldError>
        </div>
        <div className="auth__field">
          <label>
            <span className="label">Password</span>
            <input
              name="password"
              type="password"
              autoComplete={up ? 'new-password' : 'current-password'}
              {...fieldProps('password')}
            />
          </label>
          <FieldError id={errorId('password')}>{errors.password}</FieldError>
        </div>
        <FieldError alert>{formError}</FieldError>
        <button className="btn btn--solid" type="submit" disabled={pending} aria-busy={pending || undefined}>
          {up ? (pending ? 'Creating account…' : 'Create account') : pending ? 'Signing in…' : 'Sign in'}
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
