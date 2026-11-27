import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/auth/actions', () => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  requestPasswordReset: vi.fn(),
  updatePassword: vi.fn(),
}))

import SignInPage from '@/app/sign-in/page'

const signIn = async (sp: Record<string, string>) => render(await SignInPage({ searchParams: Promise.resolve(sp) }))

describe('sign-in page', () => {
  it('explains a failed confirmation or reset link', async () => {
    await signIn({ error: 'callback' })
    expect(screen.getByRole('alert')).toHaveTextContent(
      'That link didn’t work — it may have expired or been opened in a different browser. Please sign in, or sign up again to get a new link.',
    )
  })

  it('shows no link error normally', async () => {
    await signIn({})
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('links to password reset', async () => {
    await signIn({})
    expect(screen.getByRole('link', { name: 'Forgot your password?' })).toHaveAttribute('href', '/forgot-password')
  })
})
