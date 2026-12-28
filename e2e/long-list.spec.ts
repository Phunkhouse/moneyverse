import { expect, test, type Page } from '@playwright/test'
import { expectAccessible } from './axe.ts'
import { E2E_STATE_LONG, E2E_STATE_LONG_CHANGING } from './env.ts'

// Transactions and an account's page draw the newest entries and ask for older ones (MON-142,
// MON-144). The ledger has three
// entries of 100 Kč on each of the last 80 days, so the hundredth is in the middle of a day.

const parts = (page: Page) => {
  const main = page.getByRole('main')
  return {
    main,
    entries: main.getByRole('row').getByRole('button'),
    older: main.getByRole('button', { name: 'Show older' }),
    result: main.locator('p[aria-live="polite"]'),
    search: main.getByRole('searchbox', { name: 'Search transactions' }),
    /** The headings of the days, with their totals. */
    days: main.getByRole('row').filter({ has: page.getByRole('rowheader') }),
  }
}

/** The page of the account with all entries but the oldest. */
async function openAccount(page: Page) {
  await page.goto('/accounts')
  await page
    .getByRole('main')
    .getByRole('link', { name: /Běžný účet/ })
    .click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Běžný účet' }),
  ).toBeVisible()
}

test.describe('an unchanged long list', () => {
  test.use({ storageState: E2E_STATE_LONG })

  test('opens with whole days, and older ones come when asked', async ({
    page,
  }) => {
    await page.goto('/transactions')
    const { main, entries, older, days } = parts(page)
    await expect(entries).toHaveCount(102)
    // The number of all entries, not only of those shown.
    await expect(page.getByText('241 entries')).toHaveCount(1)
    await expect(days.last()).toHaveText(/[−-]300\sKč$/)
    await expectAccessible(page)

    await older.click()
    await expect(entries).toHaveCount(204)
    await expect(entries.nth(102)).toBeFocused()
    await expect(days.last()).toHaveText(/[−-]300\sKč$/)

    await older.click()
    await expect(entries).toHaveCount(241)
    await expect(older).toHaveCount(0)
    await expect(main.getByRole('button', { name: /Nejstarší/ })).toBeVisible()
    await expect(days.last()).toHaveText(/[−-]100\sKč$/)
  })

  test('a search and a filter look through the older entries too', async ({
    page,
  }) => {
    await page.goto('/transactions')
    const { main, entries, older, result, search, days } = parts(page)
    await expect(entries).toHaveCount(102)

    await search.fill('nejstarsi')
    await expect(result).toHaveText(/^1 entry · [−-]100\sKč$/)
    await expect(entries).toHaveCount(1)

    // Found more than fits: counted and added up whole, shown in parts, one entry a day.
    await search.fill('jidlo')
    await expect(result).toHaveText(/^241 entries · [−-]24\s100\sKč$/)
    await expect(entries).toHaveCount(102)
    await older.click()
    await expect(entries).toHaveCount(204)
    await search.fill('oběd')
    await expect(result).toHaveText(/^80 entries · [−-]8\s000\sKč$/)
    await expect(entries).toHaveCount(80)
    await expect(older).toHaveCount(0)
    await expect(days.last()).toHaveText(/[−-]100\sKč$/)

    await search.fill('nic takového')
    await expect(result).toHaveText('Nothing found.')

    await search.fill('')
    await expect(entries).toHaveCount(102)
    await main.getByRole('radio', { name: 'Starý účet' }).check()
    await expect(entries).toHaveCount(1)
    await expect(entries).toContainText('Nejstarší nákup')
    await main.getByRole('radio', { name: 'Běžný účet' }).check()
    await expect(entries).toHaveCount(102)
    await expect(older).toBeVisible()
  })

  test('without a connection it says that older entries may be missing', async ({
    page,
    context,
  }) => {
    await page.goto('/transactions')
    const { main, entries, older, result, search } = parts(page)
    await expect(entries).toHaveCount(102)
    const problem = main.getByText('older transactions may be missing')

    await context.setOffline(true)
    await older.click()
    await expect(problem).toBeVisible()
    await expect(entries).toHaveCount(102)
    await search.fill('nejstarsi')
    await expect(problem).toBeVisible()
    await expect(result).toBeEmpty()
    // The older ones are asked for again by themselves; that fails too before the connection is back.
    await search.fill('')
    await expect(problem).toBeVisible()

    await context.setOffline(false)
    await older.click()
    await expect(entries).toHaveCount(204)
    await expect(problem).toHaveCount(0)

    // The search that failed, asked again after another one, leaves no old message behind.
    await search.fill('oběd')
    await expect(result).toContainText('80 entries')
    await search.fill('nejstarsi')
    await expect(result).toContainText('1 entry')
    await expect(problem).toHaveCount(0)
  })

  test("an account's page opens with whole days, and older ones come when asked", async ({
    page,
    context,
  }) => {
    await openAccount(page)
    const { main, entries, older, days } = parts(page)
    await expect(entries).toHaveCount(102)
    await expect(days.last()).toHaveText(/[−-]300\sKč$/)
    await expectAccessible(page)

    await context.setOffline(true)
    await older.click()
    const problem = main.getByText('older transactions may be missing')
    await expect(problem).toBeVisible()
    await expect(entries).toHaveCount(102)
    await context.setOffline(false)

    await older.click()
    await expect(entries).toHaveCount(204)
    await expect(problem).toHaveCount(0)
    await expect(entries.nth(102)).toBeFocused()
    await expect(days.last()).toHaveText(/[−-]300\sKč$/)

    // Only this account's: the one entry of the other account is older still.
    await older.click()
    await expect(entries).toHaveCount(240)
    await expect(older).toHaveCount(0)
    // The chart has a table of its own.
    await expect(
      main.getByRole('table', { name: 'Transactions' }).getByRole('rowheader'),
    ).toHaveCount(80)
    await expect(days.last()).toHaveText(/[−-]300\sKč$/)
  })
})

test.describe('changing a long list', () => {
  test.use({ storageState: E2E_STATE_LONG_CHANGING })

  test('deleting an older entry and Undo keep the older ones shown', async ({
    page,
  }) => {
    await page.goto('/transactions')
    const { entries, older } = parts(page)
    await older.click()
    await expect(entries).toHaveCount(204)

    // The edit sheet of an older entry works as any other.
    await entries.nth(203).click()
    const sheet = page.getByRole('dialog', { name: 'Edit transaction' })
    await sheet.getByRole('button', { name: 'Delete transaction' }).click()
    await expect(sheet).toBeHidden()
    await expect(entries).toHaveCount(203)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(entries).toHaveCount(204)
  })

  test("an account's page keeps the older ones shown after a change", async ({
    page,
  }) => {
    await openAccount(page)
    const { entries, older } = parts(page)
    await older.click()
    await expect(entries).toHaveCount(204)

    await entries.nth(203).click()
    const sheet = page.getByRole('dialog', { name: 'Edit transaction' })
    await sheet.getByRole('button', { name: 'Delete transaction' }).click()
    await expect(sheet).toBeHidden()
    await expect(entries).toHaveCount(203)
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect(entries).toHaveCount(204)
  })
})
