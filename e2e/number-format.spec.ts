import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { eq } from 'drizzle-orm'
import { createDb } from '../src/server/db/client.ts'
import { user, userSetting } from '../src/server/db/schema.ts'
import { E2E_ENV, E2E_STATE_NUMBERS, E2E_URL } from './env.ts'

// MON-112, ADR 0016: in English people choose what stands between thousands. The tests share one
// invented user, who starts without a choice.
test.use({ storageState: E2E_STATE_NUMBERS, serviceWorkers: 'allow' })
test.describe.configure({ mode: 'serial' })

// A retry runs the whole file again, with the choice its tests had made (MON-128).
test.beforeAll(async () => {
  const db = createDb(E2E_ENV.DATABASE_URL)
  const [{ id }] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, 'e2e-numbers@example.test'))
  await db.delete(userSetting).where(eq(userSetting.userId, id))
})

const SCREENS = [
  ...['/', '/accounts', '/transactions', '/plan', '/plan?view=calendar'],
  ...['/charts', '/settings/language', '/settings/currency', '/data'],
]
const SPACED = /\d[\u00a0\u202f ]\d{3}(?!\d)/
const COMMAS = /\d,\d{3}(?!\d)/

/** Every number with thousands on the screens, by how it is written. */
async function thousandsOn(page: Page) {
  const found = { spaced: [] as string[], commas: [] as string[] }
  for (const path of SCREENS) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const lines = await page.evaluate(() => {
      // The two samples show both forms.
      for (const group of document.querySelectorAll('main [role=radiogroup]'))
        group.remove()
      return [
        document.body.innerText,
        ...[...document.querySelectorAll('[aria-label]')].map((e) =>
          e.getAttribute('aria-label'),
        ),
      ]
        .join('\n')
        .split('\n')
    })
    for (const line of lines) {
      if (SPACED.test(line)) found.spaced.push(`${path}: ${line}`)
      if (COMMAS.test(line)) found.commas.push(`${path}: ${line}`)
    }
  }
  return found
}

const choice = (page: Page) =>
  page.getByRole('radiogroup', { name: 'Number format' })

test('a comma is chosen for every screen and device, and a space again', async ({
  page,
  browser,
}) => {
  test.slow()
  const before = await thousandsOn(page)
  expect(before.commas).toEqual([])
  expect(before.spaced.length).toBeGreaterThan(10)

  await page.goto('/settings/language')
  await expect(
    choice(page).getByRole('radio', { name: /^121.060/ }),
  ).toHaveCount(2)
  await expect(choice(page).getByRole('radio').first()).toBeChecked()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])
  await choice(page).getByRole('radio', { name: '121,060' }).click()
  // The page loads again: its own sample has changed.
  await expect(page.getByText('26 November · 1,234.50')).toBeVisible()
  await expect(choice(page).getByRole('radio').last()).toBeChecked()

  const after = await thousandsOn(page)
  expect(after.spaced).toEqual([])
  expect(after.commas).toHaveLength(before.spaced.length)

  // Another device, which remembers nothing, changes by itself.
  const other = await browser.newContext({ storageState: E2E_STATE_NUMBERS })
  const there = await other.newPage()
  await there.goto(`${E2E_URL}/accounts`)
  await expect(there.getByRole('main')).toContainText('20,000\u00a0Kč')
  await expect(there).toHaveURL(`${E2E_URL}/accounts`)
  await other.close()

  // Czech has nothing to choose, and the choice is there again in English.
  await page.goto('/settings/language')
  await page.getByRole('radio', { name: 'Čeština' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Jazyk' }),
  ).toBeVisible()
  await expect(page.getByRole('radiogroup')).toHaveCount(1)
  await page.getByRole('radio', { name: 'English' }).click()
  await expect(choice(page).getByRole('radio').last()).toBeChecked()

  await choice(page).getByRole('radio').first().click()
  await expect(page.getByText('26 November · 1\u00a0234.50')).toBeVisible()
  await expect(choice(page).getByRole('radio').first()).toBeChecked()
})

test('typed amounts show commas and are saved as typed', async ({ page }) => {
  await page.goto('/settings/language')
  await choice(page).getByRole('radio').last().click()
  await expect(page.getByText('26 November · 1,234.50')).toBeVisible()

  await page.goto('/accounts')
  await page.getByRole('button', { name: 'Add account' }).click()
  const sheet = page.getByRole('dialog', { name: 'New account' })
  await sheet.getByLabel('Name').fill('Holiday')
  const opening = sheet.getByLabel('Opening balance')
  /** What is drawn over the field; "none" while the field shows its own text. */
  const drawn = () =>
    opening.evaluate(
      (el) => getComputedStyle(el.parentElement!, '::after').content,
    )
  await opening.pressSequentially('1,234,567.5')
  await expect(opening).toHaveValue('1234567.5')
  expect(await drawn()).toBe('none')
  await opening.blur()
  expect(await drawn()).toContain('1,234,567.5')
  // As large as the field's own text, which the drawn one stands in for.
  const sizes = await opening.evaluate((el) =>
    [getComputedStyle(el), getComputedStyle(el.parentElement!, '::after')].map(
      (style) => `${style.fontSize} ${style.fontSizeAdjust}`,
    ),
  )
  expect(sizes[1]).toBe(sizes[0])
  // A form that is reset takes the drawn amount with it.
  await opening.evaluate((el: HTMLInputElement) => el.form!.reset())
  await expect(opening).toHaveValue('')
  await expect.poll(drawn).toBe('none')
  await sheet.getByLabel('Name').fill('Holiday')
  // Left and entered again without a change, and with a whole thousand: never 1.234.
  await opening.focus()
  expect(await drawn()).toBe('none')
  await opening.fill('1 234')
  await opening.blur()
  expect(await drawn()).toContain('"1,234"')
  await opening.focus()
  await opening.blur()
  await expect(opening).toHaveJSProperty('validity.valid', true)
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Holiday' })).toBeVisible()
  await expect(page.getByRole('main')).toContainText('1,234\u00a0Kč')

  // Saved again without touching the amount, it stays the same.
  await page.getByRole('button', { name: 'Edit account' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit account' })
  await edit.getByLabel('Name').fill('Holidays')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('heading', { name: 'Holidays' })).toBeVisible()
  await expect(page.getByRole('main')).toContainText('1,234\u00a0Kč')
})

test('commas are there without a connection too', async ({ page, context }) => {
  // The device learns the choice, then stores the offline page with it.
  // The page loads again in between, so its commas are waited for, not the cookie (MON-128).
  await page.goto('/accounts')
  await expect(page.getByRole('main')).toContainText('20,000\u00a0Kč')
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    while (
      registration.installing ||
      !(registration.waiting ?? registration.active)!.scriptURL.endsWith(
        'en-comma',
      )
    )
      await new Promise((resolve) => setTimeout(resolve, 50))
  })
  const next = await context.newPage()
  await page.close()
  await next.waitForTimeout(500)
  await context.setOffline(true)
  await next.goto('/')
  await expect(
    next.getByRole('heading', { name: 'No connection', level: 1 }),
  ).toBeVisible()
  await next.getByRole('button', { name: 'Add transaction' }).click()
  const sheet = next.getByRole('dialog', { name: 'New transaction' })
  await expect(sheet).toBeVisible()
  await next.keyboard.type('1234567.5')
  await expect(
    sheet.getByText('1,234,567.5\u00a0Kč', { exact: true }).first(),
  ).toBeVisible()
})
