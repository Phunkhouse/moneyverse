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
    const text = new Intl.DateTimeFormat('cs-CZ', {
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
    .getByText(`Je čas zadat hodnoty investic za ${previous.toLowerCase()}`)
    .filter({ visible: true })
  await expect(reminder).toBeVisible()
  await page.getByRole('button', { name: 'Zadat', exact: true }).click()

  const sheet = page.getByRole('dialog', { name: 'Hodnoty investic' })
  await expect(
    sheet.getByRole('radio', { name: previous, exact: true }),
  ).toBeChecked()
  // The first field takes focus as the sheet opens (data-autofocus), so a phone's keyboard opens.
  const fund = sheet.getByLabel('Fond')
  await expect(fund).toBeFocused()
  await expect(fund).toHaveAccessibleDescription(
    /^Počáteční hodnota: 10\s000\sKč$/,
  )
  await expect(sheet.getByText('Zadáno 0 z 1')).toBeVisible()
  await fund.fill('12 500')
  await expect(sheet.getByText('Zadáno 1 z 1')).toBeVisible()
  await sheet
    .getByRole('button', {
      name: `Uložit hodnoty za ${previous.toLowerCase()}`,
    })
    .click()
  await expect(page.getByRole('status')).toContainText(
    `Uloženo 1 hodnota za ${previous.toLowerCase()}`,
  )
  await expect(reminder).toHaveCount(0)

  // The account carries last month's value into this month, which is still open.
  await page.goto('/ucty')
  await page.getByRole('link', { name: /Fond/ }).click()
  const main = page.getByRole('main')
  await expect(
    main.getByText(new RegExp(`^Hodnota za ${previous.toLowerCase()}`)),
  ).toBeVisible()
  const rows = main.getByRole('listitem')
  await expect(rows.filter({ hasText: current })).toHaveText(
    /Zatím nezadáno\s*—/,
  )
  await expect(rows.filter({ hasText: previous })).toHaveText(
    /^\S+\s*12\s500\sKč$/,
  )

  // The sheet names the month the running one still takes its value from.
  await main.getByRole('button', { name: /^Zadat/ }).click()
  await sheet.getByRole('radio', { name: current, exact: true }).click()
  await expect(fund).toHaveAccessibleDescription(
    new RegExp(`^${previous}( \\d{4})?: 12\\s500\\sKč$`),
  )
})

test('Undo puts the month back as it was', async ({ page }) => {
  const { current } = months()
  await page.goto('/ucty')
  await page.getByRole('button', { name: /^Zadat/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Hodnoty investic' })
  await sheet.getByRole('radio', { name: current, exact: true }).click()
  await sheet.getByLabel('Fond').fill('13 000')
  await sheet.getByRole('button', { name: /Uložit hodnoty/ }).click()
  await expect(page.getByRole('status')).toContainText('Uloženo 1 hodnota')
  await page.getByRole('status').getByRole('button', { name: 'Zpět' }).click()
  await expect(page.getByRole('status')).toContainText('Vráceno zpět')

  await page.getByRole('link', { name: /Fond/ }).click()
  await expect(
    page.getByRole('listitem').filter({ hasText: current }),
  ).toContainText('Zatím nezadáno')
})

test('a value that is not an amount is refused next to its field', async ({
  page,
}) => {
  await page.goto('/ucty')
  await page.getByRole('button', { name: /^Zadat/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Hodnoty investic' })
  await sheet.getByLabel('Fond').fill('12x')
  await sheet.getByRole('button', { name: /Uložit hodnoty/ }).click()
  const error = sheet.getByText('Zadejte částku jako')
  await expect(error).toBeVisible()

  // It belongs to that month only, and going back finds an empty field.
  const { previous, current } = months()
  await sheet.getByRole('radio', { name: current, exact: true }).click()
  await expect(error).toHaveCount(0)
  await sheet.getByRole('radio', { name: previous, exact: true }).click()
  await expect(error).toHaveCount(0)
  await expect(sheet.getByLabel('Fond')).toHaveValue('')
})
