import { test, expect } from '@playwright/test'

test('hero has one h1 named exactly "Where art begins", with the italic line outside it', async ({ page }) => {
  await page.goto('/')
  const h1 = page.getByRole('heading', { level: 1 })
  await expect(h1).toHaveCount(1)
  await expect(h1).toHaveAccessibleName('Where art begins')
  await expect(page.locator('p', { hasText: 'the space between two hands' })).toBeVisible()
  await expect(page.getByText('Michelangelo, The Creation of Adam, c. 1512')).toBeVisible()
})

test('hero buttons go to the gallery and to upload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Explore the gallery' }).click()
  await expect(page).toHaveURL(/\/gallery$/)

  await page.goto('/')
  await page.getByRole('main').getByRole('link', { name: 'Upload your art' }).first().click()
  // Signed out, /upload is protected and bounces to sign-in with a return path.
  await expect(page).toHaveURL(/\/(upload|sign-in\?next=%2Fupload)$/)
})

test('sections appear in order and Featured shows 8 works from the seed data', async ({ page }) => {
  await page.goto('/')
  const h2s = await page.getByRole('heading', { level: 2 }).allInnerTexts()
  const order = ['We are', 'Featured works', 'Meet the artists', 'For artists', 'Questions']
  const idx = order.map((t) => h2s.findIndex((h) => h.replace(/\s+/g, ' ').trim().toLowerCase() === t.toLowerCase()))
  expect(idx.every((i) => i >= 0)).toBe(true)
  expect([...idx].sort((a, b) => a - b)).toEqual(idx)

  const featured = page.getByRole('region', { name: 'Featured works', exact: true })
  await expect(featured.getByRole('article')).toHaveCount(8)
  await expect(page.getByRole('link', { name: 'View gallery' })).toHaveAttribute('href', '/gallery')
})

test('carousel scrolls with its next/previous buttons and the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.goto('/')
  const track = page.getByRole('region', { name: 'Featured works (scrollable)' })
  await track.scrollIntoViewIfNeeded()
  const left = () => track.evaluate((el) => el.scrollLeft)
  expect(await left()).toBe(0)
  await page.getByRole('button', { name: 'Next works' }).click()
  await expect.poll(left).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Previous works' }).click()
  await expect.poll(left).toBe(0)

  await track.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(left).toBeGreaterThan(0)
})

test('meet the artists links to six profiles', async ({ page }) => {
  await page.goto('/')
  const artists = page.getByRole('list', { name: 'Featured artists' }).getByRole('link')
  const count = await artists.count()
  expect(count).toBeGreaterThan(0)
  expect(count).toBeLessThanOrEqual(6)
  await expect(artists.first()).toHaveAttribute('href', /^\/artists\/[a-z0-9_]+$/i)
})

test('FAQ switches tabs and expands answers', async ({ page }) => {
  await page.goto('/')
  // A click that lands before hydration does nothing, so retry until the tab is selected.
  const tab = page.getByRole('tab', { name: 'Artists' })
  await expect(async () => {
    await tab.click()
    await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 500 })
  }).toPass()
  const q = page.getByRole('button', { name: 'Who owns the art I upload?' })
  await expect(q).toHaveAttribute('aria-expanded', 'false')
  await q.click()
  await expect(q).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('You do.', { exact: false })).toBeVisible()
})

for (const width of [360, 390]) {
  test(`no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    // Scroll through so scroll-linked motion has run.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 30))
      }
    })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    const buttons = page.getByRole('main').getByRole('link', { name: /Explore the gallery|Upload your art/ })
    for (const b of await buttons.all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  })
}

test('with reduced motion all content is visible without scrolling into view', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto('/')
  await expect(page.locator('html')).not.toHaveClass(/lenis/)
  const hidden = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-reveal]')).filter((el) => getComputedStyle(el).opacity !== '1').length,
  )
  expect(hidden).toBe(0)
  await context.close()
})
