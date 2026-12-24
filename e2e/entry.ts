import { expect, type Locator } from '@playwright/test'

/** The entry's category: the button that opens its search, and the search while it is open. */
export const categoryField = (sheet: Locator) =>
  sheet.getByRole('group', { name: 'Category', exact: true })

/** Chooses one of the recent categories, in two taps (MON-102). */
export async function chooseCategory(sheet: Locator, name: string) {
  const field = categoryField(sheet)
  await field.getByRole('button').first().click()
  await field
    .getByRole('group', { name: 'Recent' })
    .getByRole('button', { name, exact: true })
    .click()
  await searchClosed(sheet)
}

/** Until the search's sheet has slid away on a phone, nothing reaches the form under it. */
export const searchClosed = (sheet: Locator) =>
  expect(sheet.getByRole('searchbox')).toHaveCount(0)
