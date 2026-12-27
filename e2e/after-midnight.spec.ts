import { expect, test, type Page } from '@playwright/test'
import { todayInPrague } from '../src/ui/format.ts'
import { chooseCategory } from './entry.ts'

// The app stays open on a phone for days. The browser's clock moves here, the server's cannot
// (MON-131).

const DAY = 86_400_000
const tomorrow = () => new Date(Date.now() + DAY)
/** As the date field shows it: 27/12/2026. */
const shown = (day: Date) => todayInPrague(day).split('-').reverse().join('/')

const add = (page: Page) =>
  page.getByRole('navigation').getByRole('button', { name: 'Add transaction' })

test('an entry made after midnight is saved on the new day (AC-1)', async ({
  page,
}) => {
  await page.goto('/')
  await expect(add(page)).not.toHaveAttribute('aria-disabled', 'true')
  await page.clock.setFixedTime(tomorrow())

  await add(page).click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  await expect(sheet.getByRole('radio', { name: 'Today' })).toBeChecked()
  await expect(sheet.getByRole('textbox', { name: 'Pick a date' })).toHaveValue(
    shown(tomorrow()),
  )
  await sheet.getByRole('button', { name: '7', exact: true }).click()
  await chooseCategory(sheet, 'Jídlo')
  await sheet.getByLabel('Description').fill('Po půlnoci')
  await sheet.getByRole('button', { name: /Save expense/ }).click()
  await expect(page.getByRole('status')).toContainText('Saved')

  // As the server stored it.
  await page.goto('/transactions')
  await page
    .getByRole('main')
    .getByRole('button', { name: /Po půlnoci/ })
    .click()
  const saved = page.getByRole('dialog', { name: 'Edit transaction' })
  await expect(saved.getByRole('textbox', { name: 'Pick a date' })).toHaveValue(
    shown(tomorrow()),
  )
  await saved.getByRole('button', { name: 'Delete transaction' }).click()
  await expect(saved).toBeHidden()
})

test('the screen loads anew when the app is looked at on a new day', async ({
  page,
}) => {
  await page.goto('/')
  await expect(add(page)).not.toHaveAttribute('aria-disabled', 'true')
  let loads = 0
  page.on('request', (request) => {
    if (request.headers()['next-action']) loads++
  })
  const look = () =>
    page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

  await look()
  await page.waitForTimeout(300)
  expect(loads).toBe(0)
  await page.clock.setFixedTime(tomorrow())
  await look()
  await expect.poll(() => loads).toBe(1)
})
