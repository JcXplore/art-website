import { test, expect } from '@playwright/test'

test('signed-out visit to /upload redirects to sign-in with next', async ({ page }) => {
  await page.goto('/upload')
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fupload$/)
})

test('sign up lands signed in with display name in header, and duplicate handle is rejected', async ({
  page,
  browser,
}) => {
  const id = Date.now().toString(36)
  const handle = `e2e_${id}`
  await page.goto('/sign-up')
  await page.getByLabel('Display name').fill('Jane Tester')
  await page.getByLabel('Handle').fill(handle.toUpperCase())
  await page.getByLabel('Email').fill(`${handle}@example.com`)
  await page.getByLabel('Password').fill('correct-horse-1')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('banner')).toContainText('Jane Tester')

  const ctx = await browser.newContext()
  const p2 = await ctx.newPage()
  await p2.goto('http://localhost:3000/sign-up')
  await p2.getByLabel('Display name').fill('Other')
  await p2.getByLabel('Handle').fill(handle)
  await p2.getByLabel('Email').fill(`other_${handle}@example.com`)
  await p2.getByLabel('Password').fill('correct-horse-1')
  await p2.getByRole('button', { name: 'Create account' }).click()
  await expect(p2.getByText('That handle is taken')).toBeVisible()
  await ctx.close()
})

test('sign in with existing account, then sign out', async ({ page }) => {
  const handle = `e2e_in_${Date.now().toString(36)}`
  await page.goto('/sign-up')
  await page.getByLabel('Display name').fill('Sign In User')
  await page.getByLabel('Handle').fill(handle)
  await page.getByLabel('Email').fill(`${handle}@example.com`)
  await page.getByLabel('Password').fill('correct-horse-1')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('banner')).toContainText('Sign In User')
  await page.getByRole('button', { name: /menu/i }).click()
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in' })).toBeVisible()
  await page.goto('/sign-in?next=/upload')
  await page.getByLabel('Email').fill(`${handle}@example.com`)
  await page.getByLabel('Password').fill('correct-horse-1')
  await page.getByRole('button', { name: 'Sign in' }).last().click()
  await expect(page).toHaveURL(/\/upload$/)
})
