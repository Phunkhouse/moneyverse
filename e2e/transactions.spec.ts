import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator } from '@playwright/test'
import { E2E_STATE_LIST } from './env.ts'

// The sums and the filter on Transakce (MON-28), on an invented ledger no test changes.
test.use({ storageState: E2E_STATE_LIST })

test('each day has its total, and a filter counts one account', async ({
  page,
}) => {
  await page.goto('/transactions')
  const main = page.getByRole('main')
  // 2 000 Kč in, 500 Kč spent; the 300 Kč transfer counts as neither.
  const day = (name: string) =>
    main.getByRole('row').filter({ has: page.getByRole('rowheader', { name }) })
  const today = day('Today')
  await expect(today).toHaveText(/^Today\+1\s500\sKč$/)
  // The tests' database has no ČNB rates, so the day in euros stays in euros.
  const march = day('Tue 10 March')
  await expect(march).toHaveText(/March( 2026)?[−-]€12\.00$/)
  // Euros and crowns together cannot be added up without a rate, and the day says so.
  await expect(day('Tue 10 February')).toHaveText(/February( 2026)?no rate$/)
  await expect(main).toContainText(
    'Transfers between your own accounts don’t count as spending.',
  )

  await main.getByRole('radio', { name: 'Karta' }).check()
  await expect(today).toHaveText(/^Today[−-]500\sKč$/)
  await expect(main.getByRole('button', { name: /Nákup/ })).toBeVisible()
  // Seen from the card, the transfer is money in.
  await expect(
    main.getByRole('row').filter({ hasText: 'Splátka' }),
  ).toContainText(/\+300\sKč/)
  await expect(main.getByRole('button', { name: /Výplata/ })).toHaveCount(0)
  await expect(march).toHaveCount(0)

  await main.getByRole('radio', { name: 'All accounts' }).check()
  await expect(main.getByRole('button', { name: /Výplata/ })).toBeVisible()
})

test('search finds by name, category and note, and adds up what it found (R-6)', async ({
  page,
}) => {
  await page.goto('/transactions')
  const main = page.getByRole('main')
  const search = main.getByRole('searchbox', { name: 'Search transactions' })
  const result = main.locator('p[aria-live="polite"]')
  const entry = (name: RegExp) => main.getByRole('button', { name })

  // By category, without its accent. Crowns and euros have no common total without a rate.
  await search.fill('jidlo')
  await expect(result).toHaveText('4 entries · no rate')
  await expect(entry(/Nákup/)).toBeVisible()
  await expect(entry(/Výplata/)).toHaveCount(0)

  // Together with an account: one entry, and its day counts only that one.
  await main.getByRole('radio', { name: 'Karta' }).check()
  await expect(result).toHaveText(/^1 entry · [−-]500\sKč$/)
  await main.getByRole('radio', { name: 'All accounts' }).check()

  // By a note, and by two words from different places.
  await search.fill('účtenka')
  await expect(result).toHaveText(/^1 entry · [−-]100\sKč$/)
  await search.fill('jídlo svač')
  await expect(entry(/Svačina/)).toBeVisible()
  await expect(result).toHaveText(/^1 entry · [−-]100\sKč$/)

  // A transfer is found, and counts as neither spending nor income.
  await search.fill('transfer')
  await expect(entry(/Splátka/)).toBeVisible()
  await expect(result).toHaveText('1 entry')

  await search.fill('nic takového')
  await expect(result).toHaveText('Nothing found.')
  await expect(main.getByRole('table')).toHaveCount(0)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])

  await main.getByRole('button', { name: 'Clear search' }).click()
  await expect(search).toHaveValue('')
  await expect(entry(/Výplata/)).toBeVisible()
  await expect(result).toBeEmpty()
  // What one looks for stays out of the address.
  expect(new URL(page.url()).search).toBe('')
})

test.describe('on a computer', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('the filter by account stands in line with the search (MON-100)', async ({
    page,
  }) => {
    await page.goto('/transactions')
    const main = page.getByRole('main')
    const middle = (of: Locator) =>
      of.evaluate((el) => {
        const { top, height } = el.getBoundingClientRect()
        return top + height / 2
      })
    const chip = main.locator('.sf-choice').filter({ hasText: 'Karta' })
    await expect(chip.locator('svg')).toBeVisible()
    expect(await middle(chip)).toBeCloseTo(
      await middle(main.getByRole('searchbox')),
      0,
    )
  })

  test('the month stands in numbers above a table that opens an entry', async ({
    page,
  }) => {
    await page.goto('/transactions')
    const month = page.getByRole('region', { name: /in numbers/ })
    await expect(month).toContainText(/Income in \S+?\+2\s000\sKč/)
    await expect(month).toContainText(/Spent in \S+?500\sKč/)
    await expect(month).toContainText(/Saved in \S+?1\s500\sKč/)
    await expect(month).toContainText(/Entries in \S+?3/)

    const table = page.getByRole('table', { name: 'Transactions' })
    await expect(table.getByRole('columnheader')).toHaveText([
      'Date',
      'Name',
      'Category',
      'Account',
      'Amount',
    ])
    const row = table.getByRole('row').filter({ hasText: 'Nákup' })
    await expect(row.getByRole('cell', { name: 'Jídlo' })).toBeVisible()

    // The keyboard opens it from the name, a click from anywhere in the row.
    const sheet = page.getByRole('dialog', { name: 'Edit transaction' })
    await row.getByRole('button', { name: /Nákup/ }).press('Enter')
    await expect(sheet).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await row.getByRole('cell', { name: 'Karta' }).click()
    await expect(sheet).toBeVisible()
  })
})
