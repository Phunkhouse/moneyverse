import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { E2E_STATE_LIST } from './env.ts'

// The sums and the filter on Transakce (MON-28), on an invented ledger no test changes.
test.use({ storageState: E2E_STATE_LIST })

test('each day has its total, and a filter counts one account', async ({
  page,
}) => {
  await page.goto('/transakce')
  const main = page.getByRole('main')
  // 2 000 Kč in, 500 Kč spent; the 300 Kč transfer counts as neither.
  const day = (name: string) =>
    main.getByRole('row').filter({ has: page.getByRole('rowheader', { name }) })
  const today = day('Dnes')
  await expect(today).toHaveText(/^Dnes\+1\s500\sKč$/)
  // The tests' database has no ČNB rates, so the day in euros stays in euros.
  const march = day('út 10. března')
  await expect(march).toHaveText(/března( 2026)?[−-]12,00\s€$/)
  // Euros and crowns together cannot be added up without a rate, and the day says so.
  await expect(day('út 10. února')).toHaveText(/února( 2026)?chybí kurz$/)
  await expect(main).toContainText(
    'Převody mezi vlastními účty se nepočítají jako výdaje.',
  )

  await main.getByRole('radio', { name: 'Karta' }).check()
  await expect(today).toHaveText(/^Dnes[−-]500\sKč$/)
  await expect(main.getByRole('button', { name: /Nákup/ })).toBeVisible()
  // Seen from the card, the transfer is money in.
  await expect(
    main.getByRole('row').filter({ hasText: 'Splátka' }),
  ).toContainText(/\+300\sKč/)
  await expect(main.getByRole('button', { name: /Výplata/ })).toHaveCount(0)
  await expect(march).toHaveCount(0)

  await main.getByRole('radio', { name: 'Všechny účty' }).check()
  await expect(main.getByRole('button', { name: /Výplata/ })).toBeVisible()
})

test('search finds by name, category and note, and adds up what it found (R-6)', async ({
  page,
}) => {
  await page.goto('/transakce')
  const main = page.getByRole('main')
  const search = main.getByRole('searchbox', { name: 'Hledat v transakcích' })
  const result = main.locator('p[aria-live="polite"]')
  const entry = (name: RegExp) => main.getByRole('button', { name })

  // By category, without its accent. Crowns and euros have no common total without a rate.
  await search.fill('jidlo')
  await expect(result).toHaveText('4 záznamy · chybí kurz')
  await expect(entry(/Nákup/)).toBeVisible()
  await expect(entry(/Výplata/)).toHaveCount(0)

  // Together with an account: one entry, and its day counts only that one.
  await main.getByRole('radio', { name: 'Karta' }).check()
  await expect(result).toHaveText(/^1 záznam · [−-]500\sKč$/)
  await main.getByRole('radio', { name: 'Všechny účty' }).check()

  // By a note, and by two words from different places.
  await search.fill('účtenka')
  await expect(result).toHaveText(/^1 záznam · [−-]100\sKč$/)
  await search.fill('jídlo svač')
  await expect(entry(/Svačina/)).toBeVisible()
  await expect(result).toHaveText(/^1 záznam · [−-]100\sKč$/)

  // A transfer is found, and counts as neither spending nor income.
  await search.fill('převod')
  await expect(entry(/Splátka/)).toBeVisible()
  await expect(result).toHaveText('1 záznam')

  await search.fill('nic takového')
  await expect(result).toHaveText('Nic jsme nenašli.')
  await expect(main.getByRole('table')).toHaveCount(0)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])

  await main.getByRole('button', { name: 'Vymazat hledání' }).click()
  await expect(search).toHaveValue('')
  await expect(entry(/Výplata/)).toBeVisible()
  await expect(result).toBeEmpty()
  // What one looks for stays out of the address.
  expect(new URL(page.url()).search).toBe('')
})

test.describe('on a computer', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('the month stands in numbers above a table that opens an entry', async ({
    page,
  }) => {
    await page.goto('/transakce')
    const month = page.getByRole('region', { name: /v číslech/ })
    await expect(month).toContainText(/Příjmy za \S+\+2\s000\sKč/)
    await expect(month).toContainText(/Výdaje za \S+500\sKč/)
    await expect(month).toContainText(/Ušetřeno za \S+1\s500\sKč/)
    await expect(month).toContainText(/Záznamy za \S+3/)

    const table = page.getByRole('table', { name: 'Transakce' })
    await expect(table.getByRole('columnheader')).toHaveText([
      'Datum',
      'Název',
      'Kategorie',
      'Účet',
      'Částka',
    ])
    const row = table.getByRole('row').filter({ hasText: 'Nákup' })
    await expect(row.getByRole('cell', { name: 'Jídlo' })).toBeVisible()

    // The keyboard opens it from the name, a click from anywhere in the row.
    const sheet = page.getByRole('dialog', { name: 'Upravit transakci' })
    await row.getByRole('button', { name: /Nákup/ }).press('Enter')
    await expect(sheet).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await row.getByRole('cell', { name: 'Karta' }).click()
    await expect(sheet).toBeVisible()
  })
})
