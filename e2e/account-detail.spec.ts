import { expect, test } from '@playwright/test'
import { E2E_STATE_CURRENCY } from './env.ts'

// One account's page, with the invented ledger from global-setup.ts. Nothing is changed for good.

test('the chart gives the exact balance of a month by keyboard, pointer and table (AC-7)', async ({
  page,
}) => {
  await page.goto('/accounts')
  await page.getByRole('link', { name: /^Běžný účet/ }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Běžný účet' }),
  ).toBeVisible()

  const chart = page.getByRole('group', { name: 'Balance over time' })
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
  await page.goto('/accounts')
  await page.getByRole('link', { name: /^Karta/ }).click()
  const edit = page.getByRole('button', { name: 'Edit account' })
  const sheet = page.getByRole('dialog', { name: 'Edit account' })
  await edit.click()
  await expect(sheet.getByLabel('Name')).toHaveValue('Karta')
  await sheet.getByRole('button', { name: 'Archive' }).click()
  await expect(sheet).toBeHidden()
  // A phone's top bar has the name alone, so the page itself says it.
  const note = page.getByRole('main').getByText(/^An archived account takes/)
  await expect(note).toBeVisible()

  await edit.click()
  await sheet.getByRole('button', { name: 'Restore' }).click()
  await expect(sheet).toBeHidden()
  await expect(note).toHaveCount(0)

  await page.getByRole('link', { name: 'Back to Accounts' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Accounts' }),
  ).toBeVisible()
})

test.describe('an account’s icon and colour (R-27)', () => {
  // Not the main user: the export test counts that one's accounts.
  test.use({ storageState: E2E_STATE_CURRENCY })

  test('follow the type until chosen, and can be changed', async ({ page }) => {
    await page.goto('/accounts')
    await page.getByRole('button', { name: 'Add account' }).click()
    const add = page.getByRole('dialog', { name: 'New account' })
    const icon = (name: string) => add.getByRole('radio', { name, exact: true })
    await expect(icon('Wallet')).toBeChecked()
    await add.getByLabel('Currency').selectOption('EUR')
    await expect(icon('Euro')).toBeChecked()
    await expect(icon('Plum')).toBeChecked()
    await icon('House').check()
    await add.getByLabel('Type').selectOption('savings')
    await expect(icon('House')).toBeChecked()
    await expect(icon('Sage')).toBeChecked()

    // A problem with the name keeps every choice.
    await add.getByRole('button', { name: 'Save' }).click()
    await expect(add.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true')
    await expect(icon('House')).toBeChecked()
    await expect(add.getByLabel('Type')).toHaveValue('savings')
    await expect(add.getByLabel('Currency')).toHaveValue('EUR')
    await add.getByLabel('Name').fill('Chata')
    await add.getByRole('button', { name: 'Save' }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Chata' }),
    ).toBeVisible()
    await expect(page.getByRole('main').getByText(/€/).first()).toBeVisible()

    const open = page.getByRole('button', { name: 'Edit account' })
    const edit = page.getByRole('dialog', { name: 'Edit account' })
    await open.click()
    await expect(edit.getByLabel('Type')).toHaveValue('savings')
    await expect(edit.getByRole('radio', { name: 'House' })).toBeChecked()
    await edit.getByRole('radio', { name: 'Teal' }).check()
    await edit.getByRole('button', { name: 'Save' }).click()
    await expect(edit).toBeHidden()

    await page.reload()
    await open.click()
    await expect(edit.getByRole('radio', { name: 'House' })).toBeChecked()
    await expect(edit.getByRole('radio', { name: 'Teal' })).toBeChecked()
  })
})

test.describe('an archived investment', () => {
  test.use({ storageState: E2E_STATE_CURRENCY })

  test('keeps its carried values and offers no way to enter new ones', async ({
    page,
  }) => {
    await page.goto('/accounts')
    const main = page.getByRole('main')
    await main.getByRole('group').getByText('Archived').click()
    await main.getByRole('link', { name: /^Starý fond/ }).click()

    // The newest month is carried, so it would read "Zatím nezadáno" if it could be entered.
    await expect(main.getByRole('listitem').first()).toHaveText(
      /carried over\s*12\s000\sKč$/,
    )
    await expect(main.getByText('Not entered yet')).toHaveCount(0)
    await expect(main.getByText(/value is missing/)).toHaveCount(0)
    await expect(main.getByRole('button', { name: /^Enter/ })).toHaveCount(0)
  })
})
