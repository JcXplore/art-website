import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function artworkPath(page: Page) {
  await page.goto('/gallery')
  const href = await page.locator('a[href^="/artwork/"]').first().getAttribute('href')
  expect(href, 'gallery needs at least one artwork (npm run seed:artworks)').toBeTruthy()
  return href as string
}

async function signUp(page: Page) {
  const handle = `e2e_ax_${Date.now().toString(36)}`
  await page.goto('/sign-up?next=%2Fupload')
  await page.getByLabel('Display name').fill('A11y Tester')
  await page.getByLabel('Handle').fill(handle)
  await page.getByLabel('Email').fill(`${handle}@example.com`)
  await page.getByLabel('Password').fill('correct-horse-1')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/upload$/)
}

async function check(page: Page, path: string) {
  await page.goto(path)
  await page.waitForLoadState('networkidle')
  const results = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"] }).analyze()
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  expect(
    bad.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    `axe on ${path}`,
  ).toEqual([])
  await expect(page.locator('h1')).toHaveCount(1)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.reload()
  await page.waitForLoadState('networkidle')
  const width = await page.evaluate(() => document.documentElement.scrollWidth)
  expect(width, `scrollWidth of ${path} at 360px`).toBeLessThanOrEqual(360)
  await page.setViewportSize({ width: 1280, height: 720 })
}

const publicPaths = ['/', '/gallery', '/artists', '/cart', '/sign-in', '/forgot-password', '/privacy', '/terms']
for (const path of publicPaths) {
  test(`a11y and 360px layout: ${path}`, async ({ page }) => {
    await check(page, path)
  })
}

test('a11y and 360px layout: an artwork page', async ({ page }) => {
  await check(page, await artworkPath(page))
})

test('a11y and 360px layout: /upload (signed in)', async ({ page }) => {
  await signUp(page)
  await check(page, '/upload')
})
