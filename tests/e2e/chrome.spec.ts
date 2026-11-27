import { test, expect } from '@playwright/test'

test('header, menu and footer work at 360px without horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
  await expect(page.getByRole('link', { name: /^Cart \(0\)$/ })).toBeVisible()
  await page.getByRole('button', { name: /menu/i }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('newsletter accepts an email and a duplicate without revealing membership', async ({ page }) => {
  await page.goto('/')
  const email = `news_${Date.now().toString(36)}@example.com`
  for (let i = 0; i < 2; i++) {
    await page.getByLabel('Newsletter sign-up').fill(email)
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(page.getByText('Thank you. You are on the list.')).toBeVisible()
    await page.reload()
  }
  await page.getByLabel('Newsletter sign-up').fill('nope')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByText('Enter a valid email address.')).toBeVisible()
})
