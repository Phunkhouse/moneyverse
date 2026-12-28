import { expect, test } from '@playwright/test'

// What an iPhone shows from a tap on the home screen icon until the first page comes. iOS takes the
// image only with the tag that starts with "apple-", which Next no longer writes (seen on iOS 27).
test('a page offers launch images to an iPhone', async ({ page }) => {
  await page.goto('/')
  await expect(
    page.locator('meta[name="apple-mobile-web-app-capable"]'),
  ).toHaveAttribute('content', 'yes')

  const links = page.locator('link[rel="apple-touch-startup-image"]')
  const files = await links.evaluateAll((found) =>
    found.map((link) => link.getAttribute('href')!),
  )
  expect(files.length).toBeGreaterThan(0)
  for (const file of files) {
    const answer = await page.request.get(file)
    expect(answer.headers()['content-type'], file).toBe('image/png')
  }
})
