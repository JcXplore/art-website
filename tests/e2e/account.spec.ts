import { test, expect, type Page } from '@playwright/test'
import sharp from 'sharp'

async function signUp(page: Page, next: string) {
  const handle = `e2e_ac_${Date.now().toString(36)}${Math.floor(Math.random() * 1e3)}`
  await page.goto(`/sign-up?next=${encodeURIComponent(next)}`)
  await page.getByLabel('Display name').fill('Account Tester')
  await page.getByLabel('Handle').fill(handle)
  await page.getByLabel('Email').fill(`${handle}@example.com`)
  await page.getByLabel('Password').fill('correct-horse-1')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(new RegExp(`${next.replace(/\//g, '\\/')}$`))
  return handle
}

const noHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)

test('editing the bio shows it on the public profile', async ({ page }) => {
  const handle = await signUp(page, '/account')
  await expect(page.getByRole('heading', { level: 1, name: 'Your account' })).toBeVisible()
  await expect(page.getByText('0 MB of 150 MB used')).toBeVisible()

  const bio = `Paints quiet rooms at dawn ${Date.now().toString(36)}`
  await page.getByLabel('Bio').fill(bio)
  await page.getByLabel('Link 1 label').fill('Portfolio')
  await page.getByLabel('Link 1 URL').fill('https://portfolio.example.com')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByText('Profile saved.')).toBeVisible()

  await page.goto(`/artists/${handle}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Account Tester' })).toBeVisible()
  await expect(page.getByText(bio)).toBeVisible()
  const link = page.getByRole('link', { name: 'Portfolio' })
  await expect(link).toHaveAttribute('href', 'https://portfolio.example.com')
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer nofollow')
  await expect(link).toHaveAttribute('target', '_blank')
})

test('an http link is rejected with a message next to the field', async ({ page }) => {
  await signUp(page, '/account')
  await page.getByLabel('Link 1 label').fill('Old site')
  await page.getByLabel('Link 1 URL').fill('http://old.example.com')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByText('Links must start with https://')).toBeVisible()
  await expect(page.getByLabel('Link 1 URL')).toHaveAttribute('aria-invalid', 'true')
})

test('the liked page lists a liked piece, and starts with an empty state', async ({ page }) => {
  await signUp(page, '/account/liked')
  await expect(page.getByRole('heading', { level: 1, name: 'Your inspiration board' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Browse the gallery' })).toBeVisible()

  // A seeded artist's work, so other specs creating/deleting pieces can't interfere.
  await page.goto('/artists/demo_ada')
  const like = page.locator('button[aria-label^="Like "]').first()
  const title = (await like.getAttribute('aria-label'))!.replace(/^Like /, '').replace(/, \d+$/, '')
  // Other server actions (cart sync) post to this URL too: wait for the like's own result,
  // or navigating away aborts it.
  const saved = page.waitForResponse(
    async (r) => r.request().method() === 'POST' && (await r.text()).includes('"liked":true'),
  )
  await like.click()
  await expect(like).toHaveAttribute('aria-pressed', 'true')
  await saved

  await page.goto('/account/liked')
  await expect(page.getByRole('heading', { level: 3, name: title }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Browse the gallery' })).toHaveCount(0)
})

test('an artist edits and then deletes their own artwork', async ({ page }) => {
  test.setTimeout(90_000)
  await signUp(page, '/upload')
  const buffer = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: '#7a5a40' } })
    .jpeg()
    .toBuffer()
  await page.locator('input[type=file]').setInputFiles({ name: 'mine.jpg', mimeType: 'image/jpeg', buffer })
  await expect(page.getByAltText('Preview of the chosen image')).toBeVisible()
  const title = `Mine ${Date.now().toString(36)}`
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Medium').selectOption('illustration')
  // Never for sale, so specs that pick a for-sale artwork can't race with this delete.
  await page.getByLabel('Price on request').check()
  await page.getByRole('button', { name: 'Publish artwork' }).click()
  await expect(page).toHaveURL(/\/artwork\/[0-9a-f-]{36}$/, { timeout: 30_000 })

  await page.goto('/account/artworks')
  await expect(page.getByRole('heading', { level: 1, name: 'My artworks' })).toBeVisible()
  await page.getByRole('link', { name: `Edit ${title}` }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Edit artwork' })).toBeVisible()
  await expect(page.getByLabel('Price on request')).toBeChecked()
  await page.getByLabel('Not for sale').check()
  await expect(page.getByLabel('Price (USD)')).toHaveCount(0)
  await page.getByLabel('Title').fill(`${title} renamed`)
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page).toHaveURL(/\/account\/artworks$/)
  const row = page.getByRole('listitem').filter({ hasText: `${title} renamed` })
  await expect(row.getByText('Not for sale')).toBeVisible()

  await row.getByRole('button', { name: `Delete ${title} renamed` }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText("Delete this artwork? This can't be undone.")).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await row.getByRole('button', { name: `Delete ${title} renamed` }).click()
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByText(`${title} renamed`)).toHaveCount(0)
  await expect(page.getByText('You haven’t uploaded anything yet.')).toBeVisible()
})

test('the artists directory links to profiles and fits a 360px screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/artists')
  await expect(page.getByRole('heading', { level: 1, name: 'Artists' })).toBeVisible()
  const first = page.locator('a[href^="/artists/"]').first()
  await expect(first).toContainText(/\d+ works?/)
  expect(await noHorizontalScroll(page)).toBe(true)
  await first.click()
  await expect(page).toHaveURL(/\/artists\/[a-z0-9_]+$/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await noHorizontalScroll(page)).toBe(true)
})

test('account pages fit a 360px screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await signUp(page, '/account')
  expect(await noHorizontalScroll(page)).toBe(true)
  for (const path of ['/account/artworks', '/account/liked']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await noHorizontalScroll(page)).toBe(true)
  }
})

test('unknown artist handles return 404', async ({ page }) => {
  const res = await page.goto('/artists/no_such_artist_zz')
  expect(res?.status()).toBe(404)
})
