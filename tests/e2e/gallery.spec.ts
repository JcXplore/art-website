import { test, expect } from '@playwright/test'

test('choosing a style updates the URL and results; clearing resets', async ({ page }) => {
  await page.goto('/gallery')
  await expect(page.getByRole('heading', { name: 'Gallery', level: 1 })).toBeVisible()
  const total = async () => Number((await page.locator('p[aria-live]').innerText()).split(' ')[0])
  const all = await total()
  expect(all).toBeGreaterThan(0)

  const styles = ['Abstract', 'Figurative', 'Portrait', 'Landscape', 'Surreal', 'Minimal', 'Fantasy', 'Classical', 'Pop', 'Dark', 'Botanical', 'Architectural']
  let chosen: string | null = null
  for (const s of styles) {
    await page.goto('/gallery')
    await page.getByRole('button', { name: s, exact: true }).click()
    await page.waitForURL(/styles=/)
    if ((await total()) > 0) { chosen = s; break }
  }
  expect(chosen).not.toBeNull()
  await expect(page.getByRole('button', { name: chosen!, exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await total()).toBeLessThanOrEqual(all)

  await page.getByLabel('Sort').selectOption('most_liked')
  await page.waitForURL(/sort=most_liked/)
  expect(page.url()).toContain('styles=')

  await page.getByLabel('Search').fill('zzzz-no-such-work')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await page.waitForURL(/q=zzzz/)
  await expect(page.getByText('Nothing matches yet — try fewer filters.')).toBeVisible()
  await page.getByRole('link', { name: 'Clear filters' }).first().click()
  await page.waitForURL(/\/gallery$/)
  expect(await total()).toBe(all)
  await expect(page.getByLabel('Search')).toHaveValue('')
})

test('gallery has no horizontal scroll at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/gallery')
  await expect(page.getByRole('heading', { name: 'Gallery', level: 1 })).toBeVisible()
  await page.waitForLoadState('networkidle')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
