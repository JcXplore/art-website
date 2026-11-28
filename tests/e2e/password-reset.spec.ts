import { test, expect, type Page } from '@playwright/test'

async function signUp(page: Page, handle: string, password: string) {
  await page.goto('/sign-up')
  await page.getByLabel('Display name').fill('Reset Tester')
  await page.getByLabel('Handle').fill(handle)
  await page.getByLabel('Email').fill(`${handle}@example.com`)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('banner')).toContainText('Reset Tester')
}

test('forgot password always shows the same neutral message', async ({ page }) => {
  await page.goto('/sign-in')
  await page.getByRole('link', { name: 'Forgot your password?' }).click()
  await expect(page).toHaveURL(/\/forgot-password$/)
  await page.getByLabel('Email').fill(`nobody_${Date.now().toString(36)}@example.com`)
  await page.getByRole('button', { name: 'Send reset link' }).click()
  await expect(page.getByRole('main').getByRole('status')).toHaveText('If that email has an account, we’ve sent a reset link.')
})

test('reset-password sends signed-out visitors to sign in', async ({ page }) => {
  await page.goto('/reset-password')
  await expect(page).toHaveURL(/\/sign-in\?next=%2Freset-password$/)
})

test('a signed-in user can change their password and sign in with it', async ({ page }) => {
  const handle = `e2e_pw_${Date.now().toString(36)}`
  await signUp(page, handle, 'old-password-1')

  await page.goto('/reset-password')
  await page.getByLabel('New password', { exact: true }).fill('new-password-1')
  await page.getByLabel('Confirm new password').fill('new-password-1')
  await page.getByRole('button', { name: 'Change password' }).click()
  await expect(page).toHaveURL(/\/account$/)

  await page.getByRole('button', { name: /menu/i }).click()
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible()

  await page.goto('/sign-in')
  await page.getByLabel('Email').fill(`${handle}@example.com`)
  await page.getByLabel('Password').fill('old-password-1')
  await page.getByRole('button', { name: 'Sign in' }).last().click()
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Incorrect email or password')
  // React resets the form after a submitted action, so fill both fields again.
  await page.getByLabel('Email').fill(`${handle}@example.com`)
  await page.getByLabel('Password').fill('new-password-1')
  await page.getByRole('button', { name: 'Sign in' }).last().click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('banner')).toContainText('Reset Tester')
})
