import { expect, test } from '@playwright/test'

// AC-6 with invented data: the fund from global-setup.ts has no monthly values yet.

function months() {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const [y, m] = today.split('-').map(Number)
  const name = (year: number, month: number) => {
    const text = new Intl.DateTimeFormat('en-GB', {
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, 1)))
    return text.charAt(0).toUpperCase() + text.slice(1)
  }
  const prev = m === 1 ? [y - 1, 12] : [y, m - 1]
  return { previous: name(prev[0], prev[1]), current: name(y, m) }
}

test('last month’s values are entered on one screen, and the current month carries them (AC-6)', async ({
  page,
}) => {
  const { previous, current } = months()
  await page.goto('/')
  const reminder = page
    .getByText(`1 investment needs its ${previous} value.`)
    .filter({ visible: true })
  await expect(reminder).toBeVisible()
  await page.getByRole('button', { name: 'Enter', exact: true }).click()

  const sheet = page.getByRole('dialog', { name: 'Investment values' })
  await expect(
    sheet.getByRole('radio', { name: previous, exact: true }),
  ).toBeChecked()
  // The first field takes focus as the sheet opens (data-autofocus), so a phone's keyboard opens.
  const fund = sheet.getByLabel('Fond')
  await expect(fund).toBeFocused()
  await expect(fund).toHaveAccessibleDescription(/^Opening value: 10\s000\sKč$/)
  await expect(sheet.getByText('0 of 1 entered')).toBeVisible()
  await fund.fill('12 500')
  await expect(sheet.getByText('1 of 1 entered')).toBeVisible()
  await sheet
    .getByRole('button', {
      name: `Save ${previous} values`,
    })
    .click()
  await expect(page.getByRole('status')).toContainText(
    `Saved 1 value for ${previous}`,
  )
  await expect(reminder).toHaveCount(0)

  // The account carries last month's value into this month, which is still open.
  await page.goto('/accounts')
  await page.getByRole('link', { name: /Fond/ }).click()
  const main = page.getByRole('main')
  await expect(
    main.getByText(new RegExp(`^Value from ${previous}`)),
  ).toBeVisible()
  const rows = main.getByRole('listitem')
  await expect(rows.filter({ hasText: current })).toHaveText(
    /Not entered yet\s*—/,
  )
  await expect(rows.filter({ hasText: previous })).toHaveText(
    /^\S+\s*12\s500\sKč$/,
  )

  // The sheet names the month the running one still takes its value from.
  await main.getByRole('button', { name: /^Enter/ }).click()
  await sheet.getByRole('radio', { name: current, exact: true }).click()
  await expect(fund).toHaveAccessibleDescription(
    new RegExp(`^${previous}( \\d{4})?: 12\\s500\\sKč$`),
  )
})

test('Undo puts the month back as it was', async ({ page }) => {
  const { current } = months()
  await page.goto('/accounts')
  await page.getByRole('button', { name: /^Enter/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Investment values' })
  await sheet.getByRole('radio', { name: current, exact: true }).click()
  await sheet.getByLabel('Fond').fill('13 000')
  await sheet.getByRole('button', { name: /Save .+ values/ }).click()
  await expect(page.getByRole('status')).toContainText('Saved 1 value')
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('status')).toContainText('Undone')

  await page.getByRole('link', { name: /Fond/ }).click()
  await expect(
    page.getByRole('listitem').filter({ hasText: current }),
  ).toContainText('Not entered yet')
})

test('a value that is not an amount is refused next to its field', async ({
  page,
}) => {
  await page.goto('/accounts')
  await page.getByRole('button', { name: /^Enter/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Investment values' })
  await sheet.getByLabel('Fond').fill('12x')
  await sheet.getByRole('button', { name: /Save .+ values/ }).click()
  const error = sheet.getByText('Enter an amount such as')
  await expect(error).toBeVisible()

  // It belongs to that month only, and going back finds an empty field.
  const { previous, current } = months()
  await sheet.getByRole('radio', { name: current, exact: true }).click()
  await expect(error).toHaveCount(0)
  await sheet.getByRole('radio', { name: previous, exact: true }).click()
  await expect(error).toHaveCount(0)
  await expect(sheet.getByLabel('Fond')).toHaveValue('')
})
