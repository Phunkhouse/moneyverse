import { expect, test } from '@playwright/test'
import { E2E_STATE_CLOSED } from './env.ts'

// MON-73 with an invented user whose only fund is due.
test.use({ storageState: E2E_STATE_CLOSED })

test('closing the values reminder hides it everywhere and on other devices, with Undo', async ({
  page,
  browser,
}) => {
  const card = page.getByText(/^1 investment needs its/)
  const close = page.getByRole('button', { name: 'Close reminder' })

  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await expect(card).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    ),
  ).toBeLessThanOrEqual(0)
  const box = await close.boundingBox()
  expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44)

  await close.press('Enter')
  const closed = page.getByRole('status').filter({ hasText: 'Closed until' })
  await expect(closed).toBeVisible()
  await expect(card).toHaveCount(0)
  await expect(page.locator('[tabindex="-1"]:focus')).toHaveCount(1)

  // Another device of the same user, on the other screens; the value can still be entered.
  const context = await browser.newContext({ storageState: E2E_STATE_CLOSED })
  const other = await context.newPage()
  await other.goto('/accounts')
  await expect(
    other.getByRole('button', { name: 'Enter values' }),
  ).toBeVisible()
  await expect(
    other.getByRole('button', { name: 'Close reminder' }),
  ).toHaveCount(0)
  await other.getByRole('link', { name: /^Fond/ }).click()
  // Last month and the running one.
  await expect(other.getByText('Not entered yet').first()).toBeVisible()
  await expect(other.getByText(/value is missing/)).toHaveCount(0)
  await other.getByRole('button', { name: 'Enter', exact: true }).click()
  await expect(other.getByText('0 of 1 entered')).toBeVisible()
  await context.close()

  await closed.getByRole('button', { name: 'Undo' }).click()
  await expect(card).toBeVisible()
  await page.reload()
  await expect(card).toBeVisible()
})
