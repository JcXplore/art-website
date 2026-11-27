import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthForm } from '@/components/AuthForm'
import { ResetPasswordForm } from '@/components/PasswordForms'

describe('AuthForm inline validation', () => {
  it('does not use the browser’s validation bubbles', () => {
    const { container } = render(<AuthForm mode="sign-in" action={vi.fn()} next="/" />)
    expect(container.querySelector('form')).toHaveAttribute('novalidate')
  })

  it('shows messages under empty fields on submit, focuses the first, and does not call the action', async () => {
    const action = vi.fn()
    render(<AuthForm mode="sign-in" action={action} next="/" />)
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Enter your email address.')
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.')
    expect(email).toHaveFocus()
    expect(action).not.toHaveBeenCalled()
  })

  it('does not flag an empty field just because it was tabbed past', async () => {
    render(<AuthForm mode="sign-in" action={vi.fn()} next="/" />)
    await userEvent.click(screen.getByLabelText('Email'))
    await userEvent.tab()
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid')
  })

  it('checks a filled field when you leave it', async () => {
    render(<AuthForm mode="sign-in" action={vi.fn()} next="/" />)
    await userEvent.type(screen.getByLabelText('Email'), 'jane@')
    await userEvent.tab()
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('That email doesn’t look right — check for a typo.')
  })

  it('clears an error as soon as it is fixed', async () => {
    render(<AuthForm mode="sign-in" action={vi.fn()} next="/" />)
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await userEvent.type(screen.getByLabelText('Email'), 'jane@example.com')
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByText('Enter your email address.')).not.toBeInTheDocument()
  })

  it('does not shift the button while it is pressed (field-leave checks wait for the release)', async () => {
    const user = userEvent.setup()
    render(<AuthForm mode="sign-up" action={vi.fn()} next="/" />)
    await user.type(screen.getByLabelText('Password'), 'short')
    const button = screen.getByRole('button', { name: 'Create account' })
    await user.pointer({ keys: '[MouseLeft>]', target: button })
    // Pressed but not released: the password field has lost focus, yet no message has appeared.
    expect(screen.getByLabelText('Password')).not.toHaveAttribute('aria-invalid')
    await user.pointer({ keys: '[/MouseLeft]', target: button })
    // The click went through, so the whole form was checked and the first problem focused.
    expect(screen.getByLabelText('Display name')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Display name')).toHaveFocus()
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Use at least 8 characters.')
  })

  it('submits valid input to the action', async () => {
    const action = vi.fn().mockResolvedValue({})
    render(<AuthForm mode="sign-in" action={action} next="/" />)
    await userEvent.type(screen.getByLabelText('Email'), 'jane@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'secret')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('accepts a mixed-case handle on sign-up (the server lowercases it)', async () => {
    const action = vi.fn().mockResolvedValue({})
    render(<AuthForm mode="sign-up" action={action} next="/" />)
    await userEvent.type(screen.getByLabelText('Display name'), 'Jane')
    await userEvent.type(screen.getByLabelText('Handle'), 'Jane_Doe')
    await userEvent.type(screen.getByLabelText('Email'), 'jane@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'longenough')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByLabelText('Handle')).not.toHaveAttribute('aria-invalid')
    expect(action).toHaveBeenCalledTimes(1)
  })
})

describe('ResetPasswordForm inline validation', () => {
  it('flags a mismatched confirmation without calling the action', async () => {
    const action = vi.fn()
    render(<ResetPasswordForm action={action} />)
    await userEvent.type(screen.getByLabelText('New password'), 'longenough')
    await userEvent.type(screen.getByLabelText('Confirm new password'), 'different1')
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }))
    expect(screen.getByLabelText('Confirm new password')).toHaveAccessibleDescription('The passwords don’t match.')
    expect(action).not.toHaveBeenCalled()
  })
})
