import { existsSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

const admin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

test('signed-out cart merges into the account on sign-in and persists server-side', async ({ page }) => {
  test.setTimeout(60_000)
  const db = admin()
  const { data: sale } = await db.from('artworks').select('id').eq('status', 'for_sale').limit(2)
  const ids = (sale ?? []).map((a) => a.id)
  expect(ids).toHaveLength(2)

  await page.goto('/')
  await page.evaluate((v) => localStorage.setItem('cart:v1', v), JSON.stringify(ids))
  await page.reload()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Cart (2)' })).toBeVisible()

  await page.goto('/cart')
  await expect(page.getByRole('button', { name: /^Remove / })).toHaveCount(2)
  const checkout = page.getByRole('button', { name: 'Checkout coming soon' })
  await expect(checkout).toHaveText('Checkout coming soon')
  await expect(checkout).toHaveAttribute('aria-disabled', 'true')
  await checkout.focus()
  await expect(checkout).toBeFocused()
  await checkout.click({ force: true })
  await page.getByLabel('Tell me when buying opens').fill(`wait_${Date.now().toString(36)}@example.com`)
  await page.getByRole('button', { name: 'Notify me' }).click()
  await expect(page.getByText(/let you know when buying opens/)).toBeVisible()

  const handle = `e2e_cart_${Date.now().toString(36)}`
  await page.goto('/sign-up')
  await page.getByLabel('Display name').fill('Cart Tester')
  await page.getByLabel('Handle').fill(handle)
  await page.getByLabel('Email').fill(`${handle}@example.com`)
  await page.getByLabel('Password').fill('correct-horse-1')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('banner')).toContainText('Cart Tester')
  await expect(page.getByRole('banner').getByRole('link', { name: 'Cart (2)' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('cart:v1'))).toBeNull()

  await page.reload()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Cart (2)' })).toBeVisible()
  const { data: profile } = await db.from('profiles').select('id').eq('handle', handle).single()
  const { data: rows } = await db.from('cart_items').select('artwork_id').eq('user_id', profile!.id)
  expect((rows ?? []).map((r) => r.artwork_id).sort()).toEqual([...ids].sort())

  await page.goto('/cart')
  await page.getByRole('button', { name: /^Remove / }).first().click()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Cart (1)' })).toBeVisible()
})
