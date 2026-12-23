import { expect, test } from '@playwright/test'
import { E2E_STATE_ENGLISH } from './env.ts'

// Addresses were Czech until MON-66 (next.config.ts): saved links and open invites still work.

test.describe('signed in', () => {
  test.use({ storageState: E2E_STATE_ENGLISH })

  for (const { old, now, title } of [
    { old: '/ucty', now: '/accounts', title: 'Accounts' },
    { old: '/transakce', now: '/transactions', title: 'Transactions' },
    { old: '/kategorie', now: '/categories', title: 'Categories' },
    { old: '/grafy', now: '/charts', title: 'Charts' },
    { old: '/nastaveni', now: '/settings', title: 'Settings' },
    { old: '/plan?zobrazeni=kalendar', now: '/plan', title: 'Plan' },
  ])
    test(`${old} opens ${now}`, async ({ page }) => {
      await page.goto(old)
      expect(new URL(page.url()).pathname).toBe(now)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
    })

  test('the old link to the calendar still opens it', async ({ page }) => {
    await page.goto('/plan?zobrazeni=kalendar')
    await expect(page.getByRole('radio', { name: 'Calendar' })).toBeChecked()
  })

  test("the old link to an account opens that account's page", async ({
    page,
  }) => {
    await page.goto('/accounts')
    const link = page.locator('main a[href^="/accounts/"]').first()
    const address = (await link.getAttribute('href'))!
    await page.goto(address.replace('/accounts', '/ucty'))
    await expect(page).toHaveURL(address)
    await expect(
      page.getByRole('link', { name: /Accounts/ }).first(),
    ).toBeVisible()
  })
})

test.describe('signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('an old invite link keeps its token', async ({ page }) => {
    await page.goto('/pozvanka#ukazkovy-token')
    // Without a token the page says the link is incomplete; with one it hides it from the address.
    await expect(
      page.getByRole('button', { name: 'Create passkey' }),
    ).toBeVisible()
    await expect(page).toHaveURL('/invite')
  })

  test('the old sign-in address and an old page lead to sign-in', async ({
    page,
  }) => {
    for (const old of ['/prihlaseni', '/ucty']) {
      await page.goto(old)
      await expect(page).toHaveURL('/sign-in')
    }
  })
})

test('old addresses move for good and keep their query', async ({
  request,
}) => {
  for (const [old, now] of [
    ['/ucty', '/accounts'],
    ['/ucty/acc-1?a=1', '/accounts/acc-1?a=1'],
    ['/transakce?a=1', '/transactions?a=1'],
    ['/prihlaseni/ukazka', '/sign-in/demo'],
  ] as const) {
    const response = await request.get(old, { maxRedirects: 0 })
    expect(response.status(), old).toBe(308)
    expect(response.headers().location, old).toBe(now)
  }
})
