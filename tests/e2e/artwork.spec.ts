import { test, expect } from '@playwright/test'
import { siteConfig } from '../../lib/config'

// A seeded artist's work: other specs upload and delete pieces, which would
// race with the newest work in the gallery.
async function firstArtworkHref(page: import('@playwright/test').Page) {
  await page.goto('/artists/demo_ada')
  const link = page.locator('a[href^="/artwork/"]').first()
  return (await link.getAttribute('href'))!
}

test('artwork page exposes preview-only share metadata', async ({ page }) => {
  const href = await firstArtworkHref(page)
  await page.goto(href)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const og = await page.locator('meta[property="og:image"]').first().getAttribute('content')
  expect(og).toContain('/previews/')
  expect(og).not.toContain('/originals/')
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image')
  const title = await page.locator('meta[property="og:title"]').getAttribute('content')
  expect(title).toContain(' by ')
  expect(title).toContain(siteConfig.name)
})

test('report dialog submits and confirms', async ({ page }) => {
  await page.goto(await firstArtworkHref(page))
  await page.getByRole('button', { name: 'Report' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Spam').check()
  await dialog.getByLabel('Note (optional)').fill('e2e report')
  await dialog.getByRole('button', { name: 'Send report' }).click()
  await expect(dialog.getByText('Thanks — we\'ll take a look.')).toBeVisible()
})

test('report dialog closes on Escape and returns focus', async ({ page }) => {
  await page.goto(await firstArtworkHref(page))
  const trigger = page.getByRole('button', { name: 'Report' })
  await trigger.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('unknown and invalid ids return 404', async ({ page }) => {
  for (const id of ['00000000-0000-4000-8000-000000000000', 'not-a-uuid']) {
    const res = await page.goto(`/artwork/${id}`)
    expect(res?.status()).toBe(404)
    await expect(page.getByRole('link', { name: 'Back to the gallery' })).toBeVisible()
  }
})

test('artwork page has no horizontal scroll at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto(await firstArtworkHref(page))
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(overflow).toBe(false)
})
