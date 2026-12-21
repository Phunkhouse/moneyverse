import { expect, test } from '@playwright/test'

// These tests run against a production build, where signing in as a seeded person must not exist
// (seeds/README.md), even with a local database and host.
test('the local sign-in is not in a production build', async ({
  page,
  request,
}) => {
  const path = '/prihlaseni/ukazka'
  expect((await request.get(path)).status()).toBe(404)
  const post = await request.post(path, { form: { id: 'usr-full' } })
  expect(post.status()).toBe(404)
  expect(post.headers()['set-cookie']).toBeUndefined()
  await page.goto('/prihlaseni')
  await expect(page.getByRole('link', { name: /Ukázková data/ })).toHaveCount(0)
})
