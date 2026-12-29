import { expect, test, type Page } from '@playwright/test'
import { expectAccessible } from './axe.ts'
import { E2E_STATE_CZECH, E2E_STATE_ENGLISH, E2E_URL } from './env.ts'

// MON-145: dots instead of every amount and percentage, on this device only. The users have
// something on every screen, and no other test counts on their cookies.
test.use({ storageState: E2E_STATE_ENGLISH })

const hide = { name: 'mv-hide', value: '1', url: E2E_URL }
const screens = [
  '/',
  '/transactions',
  '/accounts',
  '/plan',
  '/plan?view=calendar',
  '/plan?view=forecasts',
  '/charts',
  '/categories',
  '/settings',
]

/** An amount, a percentage or a number with thousands. */
const NUMBER =
  /[€$]\d|\d[\d\u00a0 .,]*(?:[mk]|mil\.|tis\.)?[\u00a0 ]?(?:Kč|€|US\$|%)|\d[\u00a0 ,]\d{3}(?!\d)/

/** Where one is found: in a line of text, a chart, or what a screen reader says. */
async function numbersOn(page: Page) {
  const texts = await page.evaluate(() => [
    ...document.body.innerText.split(/[\n\t]/),
    ...[...document.querySelectorAll('svg text')].map((e) => e.textContent),
    ...[...document.querySelectorAll('body *')].flatMap((e) =>
      ['aria-label', 'title', 'placeholder', 'alt'].map(
        (name) => e.getAttribute(name) ?? '',
      ),
    ),
  ])
  return texts.filter((text) => NUMBER.test(text))
}

async function open(page: Page, path: string) {
  await page.goto(path)
  await expect(
    page.getByRole('main').locator('[aria-busy="true"]').filter({
      visible: true,
    }),
  ).toHaveCount(0)
}

test('a switch in Settings hides numbers here, until it is turned off', async ({
  page,
  browser,
}) => {
  await open(page, '/')
  expect((await numbersOn(page)).length).toBeGreaterThan(0)

  await open(page, '/settings')
  const toggle = page.getByRole('switch', { name: 'Hide numbers' })
  await expect(toggle).not.toBeChecked()
  await page.getByText('Hide numbers').click()
  // The page loads again with it.
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB')
  await expect(toggle).toBeChecked()
  await expect(toggle).toBeEnabled()
  await expectAccessible(page)
  const kept = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'mv-hide',
  )
  expect(kept?.expires).toBeGreaterThan(Date.now() / 1000 + 300 * 86_400)

  await page.getByRole('link', { name: 'Overview' }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Overview')
  await expect(page.getByRole('main')).toContainText('•••')
  expect(await numbersOn(page)).toEqual([])

  // The same person on another device.
  const other = await browser.newContext({ storageState: E2E_STATE_ENGLISH })
  const elsewhere = await other.newPage()
  await open(elsewhere, `${E2E_URL}/`)
  expect((await numbersOn(elsewhere)).length).toBeGreaterThan(0)
  await other.close()

  await open(page, '/settings')
  await page.getByText('Hide numbers').click()
  await expect(toggle).not.toBeChecked()
  await expect(toggle).toBeEnabled()
  await open(page, '/')
  expect((await numbersOn(page)).length).toBeGreaterThan(0)
})

for (const [language, version, state] of [
  ['English', 'en', E2E_STATE_ENGLISH],
  ['Czech', 'cs', E2E_STATE_CZECH],
] as const)
  test.describe(`in ${language}`, () => {
    test.use({ storageState: state })

    test('no screen shows a number', async ({ page, context }) => {
      await context.addCookies([
        hide,
        // Else the first page loads again in the account's language.
        { name: 'mv-lang', value: version, url: E2E_URL },
      ])
      for (const path of screens) {
        await open(page, path)
        expect.soft(await numbersOn(page), path).toEqual([])
      }
      await open(page, '/accounts')
      const accounts = await page
        .getByRole('main')
        .locator('a[href^="/accounts/"]')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href')!))
      expect(accounts.length).toBeGreaterThan(0)
      for (const path of new Set(accounts)) {
        await open(page, path)
        expect.soft(await numbersOn(page), path).toEqual([])
      }
    })
  })

test('an entry being made shows its own amount', async ({ page, context }) => {
  await context.addCookies([hide])
  await open(page, '/')
  await page.getByRole('button', { name: 'Add transaction' }).first().click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  for (const digit of '129')
    await sheet.getByRole('button', { name: digit, exact: true }).click()
  await expect(
    sheet.getByRole('button', { name: /^Save expense · 129\sKč$/ }),
  ).toBeVisible()
})
