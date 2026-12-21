import { expect, test } from '@playwright/test'
import { E2E_STATE_CURRENCY } from './env.ts'

// One account's page, with the invented ledger from global-setup.ts. Nothing is changed for good.

test('the chart gives the exact balance of a month by keyboard, pointer and table (AC-7)', async ({
  page,
}) => {
  await page.goto('/ucty')
  await page.getByRole('link', { name: /^Běžný účet/ }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Běžný účet' }),
  ).toBeVisible()

  const chart = page.getByRole('group', { name: 'Vývoj zůstatku' })
  const now = (
    await chart.locator('tbody tr').last().getByRole('cell').innerText()
  ).trim()
  expect(now).toMatch(/\d\sKč$/)
  // The key figure is the chart's last value.
  await expect(
    page.getByRole('main').getByText(now, { exact: true }).first(),
  ).toBeVisible()

  await chart.focus()
  await page.keyboard.press('ArrowLeft')
  const tip = chart.getByRole('status')
  await expect(tip).toContainText(now)
  await page.keyboard.press('Escape')
  await expect(tip).toBeHidden()

  // The first month is at the left edge of the plot, with its own value.
  const first = chart.locator('tbody tr').first()
  const box = (await chart.locator('svg').boundingBox())!
  await page.mouse.move(box.x + 58, box.y + box.height / 2)
  await expect(tip).toContainText(
    (await first.getByRole('rowheader').innerText()).trim(),
  )
  await expect(tip).toContainText(
    (await first.getByRole('cell').innerText()).trim(),
  )
})

test('the account is edited and archived from its top bar, and the arrow leads back', async ({
  page,
}) => {
  await page.goto('/ucty')
  await page.getByRole('link', { name: /^Karta/ }).click()
  const edit = page.getByRole('button', { name: 'Upravit účet' })
  const sheet = page.getByRole('dialog', { name: 'Upravit účet' })
  await edit.click()
  await expect(sheet.getByLabel('Název')).toHaveValue('Karta')
  await sheet.getByRole('button', { name: 'Archivovat' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByText('Archivované', { exact: true })).toBeVisible()

  await edit.click()
  await sheet.getByRole('button', { name: 'Obnovit' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByText('Archivované', { exact: true })).toHaveCount(0)

  await page.getByRole('link', { name: 'Zpět na Účty' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Účty' }),
  ).toBeVisible()
})

test.describe('an archived investment', () => {
  test.use({ storageState: E2E_STATE_CURRENCY })

  test('keeps its carried values and offers no way to enter new ones', async ({
    page,
  }) => {
    await page.goto('/ucty')
    const main = page.getByRole('main')
    await main.getByText('Archivované').click()
    await main.getByRole('link', { name: /^Starý fond/ }).click()

    // The newest month is carried, so it would read "Zatím nezadáno" if it could be entered.
    await expect(main.getByRole('listitem').first()).toHaveText(
      /převzato\s*12\s000\sKč$/,
    )
    await expect(main.getByText('Zatím nezadáno')).toHaveCount(0)
    await expect(main.getByText(/^Chybí hodnota/)).toHaveCount(0)
    await expect(main.getByRole('button', { name: /^Zadat/ })).toHaveCount(0)
  })
})
