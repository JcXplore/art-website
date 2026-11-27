import { test, expect, type Page } from '@playwright/test'
import sharp from 'sharp'

async function signUp(page: Page) {
  const handle = `e2e_up_${Date.now().toString(36)}`
  await page.goto('/sign-up?next=%2Fupload')
  await page.getByLabel('Display name').fill('Upload Tester')
  await page.getByLabel('Handle').fill(handle)
  await page.getByLabel('Email').fill(`${handle}@example.com`)
  await page.getByLabel('Password').fill('correct-horse-1')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page).toHaveURL(/\/upload$/)
}

const image = (w: number, h: number) =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#8a6a4f' } }).jpeg().toBuffer()

test('signed-in user uploads a 2000×1500 JPEG and lands on its artwork page', async ({ page }) => {
  test.setTimeout(60_000)
  await signUp(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Upload artwork' })).toBeVisible()
  await expect(page.getByText('0 MB of 150 MB used')).toBeVisible()

  await page.locator('input[type=file]').setInputFiles({
    name: 'study.jpg',
    mimeType: 'image/jpeg',
    buffer: await image(2000, 1500),
  })
  await expect(page.getByAltText('Preview of the chosen image')).toBeVisible()

  const title = `E2E study ${Date.now().toString(36)}`
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Medium').selectOption('photography')
  await page.getByLabel('Abstract').check()
  await page.getByLabel('Minimal').check()
  await page.getByLabel('Dark').check()
  await expect(page.getByLabel('Pop')).toBeDisabled()
  await page.getByLabel('Price (USD)').fill('45')
  await page.getByLabel('Faint name in corner').check()
  await page.getByRole('button', { name: 'Publish artwork' }).click()

  await expect(page).toHaveURL(/\/artwork\/[0-9a-f-]{36}$/, { timeout: 30_000 })
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
})

test('a too-small image is rejected in the browser with a plain-language message', async ({ page }) => {
  await signUp(page)
  await page.locator('input[type=file]').setInputFiles({
    name: 'small.jpg',
    mimeType: 'image/jpeg',
    buffer: await image(900, 600),
  })
  await expect(
    page.getByText('This image is 900 px on its longest side — it needs to be at least 1200 px.'),
  ).toBeVisible()
})

test('price is only shown for work that is for sale', async ({ page }) => {
  await signUp(page)
  await expect(page.getByLabel('Price (USD)')).toBeVisible()
  await page.getByLabel('Not for sale').check()
  await expect(page.getByLabel('Price (USD)')).toHaveCount(0)
})
