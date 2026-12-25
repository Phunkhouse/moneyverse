import { expect, test, type Page } from '@playwright/test'
import { categoryField, chooseCategory, searchClosed } from './entry.ts'

// AC-1, AC-3 and AC-4 on a phone-sized screen, against invented data from global-setup.ts.

async function openQuickAdd(page: Page, path = '/') {
  await page.goto(path)
  const add = page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
  // The button waits until the user's accounts and categories have loaded.
  await expect(add).not.toHaveAttribute('aria-disabled', 'true')
  await add.click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  await expect(sheet).toBeVisible()
  return sheet
}

async function typeAmount(
  sheet: ReturnType<Page['getByRole']>,
  digits: string,
) {
  for (const digit of digits) {
    await sheet.getByRole('button', { name: digit, exact: true }).click()
  }
}

test('saves an expense in three taps after the amount, with account and date pre-filled (AC-1)', async ({
  page,
}) => {
  const sheet = await openQuickAdd(page, '/transactions')
  await typeAmount(sheet, '129')
  // Pre-filled: the account used last and today.
  await expect(sheet.getByRole('radio', { name: 'Karta' })).toBeChecked()
  await expect(sheet.getByRole('radio', { name: 'Today' })).toBeChecked()
  // Taps 1 and 2: a recent category. Tap 3: save.
  await chooseCategory(sheet, 'Jídlo')
  await sheet.getByRole('button', { name: /Save expense/ }).click()

  await expect(page.getByRole('status')).toContainText('Saved 129 Kč · Jídlo')
  await expect(sheet).toBeHidden()
  const list = page.getByRole('main')
  await expect(
    list.getByRole('button', { name: /Jídlo.*129\sKč/ }).first(),
  ).toBeVisible()
})

// Entry speed (RK-3): the keypad, the category and saving need no scrolling on a phone, and choosing
// a category moves nothing under the finger.
test('the keypad, category and save button are in view on opening', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const sheet = await openQuickAdd(page)
  const category = categoryField(sheet)
  const save = sheet.getByRole('button', { name: /Save expense/ })
  await expect(
    sheet.getByRole('button', { name: '0', exact: true }),
  ).toBeInViewport({ ratio: 1 })
  await expect(category).toBeInViewport({ ratio: 1 })
  await expect(save).toBeInViewport({ ratio: 1 })

  const before = await category.evaluate((e) => (e as HTMLElement).offsetHeight)
  await chooseCategory(sheet, 'Jídlo')
  await expect(category.getByRole('button', { name: /^Jídlo/ })).toBeVisible()
  expect(await category.evaluate((e) => (e as HTMLElement).offsetHeight)).toBe(
    before,
  )
  await expect(save).toBeInViewport({ ratio: 1 })
})

// Another day comes from the date field's calendar: neither Dnes nor Včera is chosen then, and a
// cleared field saves nothing until a day is chosen again.
test('a day from the calendar replaces Today and Yesterday', async ({
  page,
}) => {
  const sheet = await openQuickAdd(page)
  await typeAmount(sheet, '42')
  await chooseCategory(sheet, 'Jídlo')

  await sheet.getByRole('button', { name: 'Pick a date' }).click()
  const calendar = page.getByRole('dialog', { name: 'Pick a date' })
  // The 1st of last month: always in the past, and never yesterday.
  await calendar.getByRole('button', { name: 'Previous month' }).click()
  await calendar
    .getByRole('gridcell')
    .filter({ hasText: /^1$/ })
    .first()
    .click()
  await expect(calendar).toBeHidden()

  await expect(sheet.getByRole('textbox', { name: 'Pick a date' })).toHaveValue(
    /^01\//,
  )
  await expect(sheet.getByRole('radio', { name: 'Today' })).not.toBeChecked()
  await expect(
    sheet.getByRole('radio', { name: 'Yesterday' }),
  ).not.toBeChecked()

  const save = sheet.getByRole('button', { name: /Save expense/ })
  await sheet.getByRole('textbox', { name: 'Pick a date' }).fill('')
  await sheet.getByRole('textbox', { name: 'Pick a date' }).blur()
  await expect(save).toBeDisabled()
  await sheet.getByRole('radio', { name: 'Today' }).click()
  await expect(save).toBeEnabled()
})

// A transfer needs two different accounts: the same one twice is an error read out at once
// (Subfloor's Note as an alert), and nothing can be saved until another account is chosen.
test('a transfer to the same account is refused', async ({ page }) => {
  const sheet = await openQuickAdd(page)
  await typeAmount(sheet, '42')
  await sheet.getByRole('radio', { name: 'Transfer' }).click()
  const from = sheet.getByRole('radiogroup', { name: 'From account' })
  const to = sheet.getByRole('radiogroup', { name: 'To account' })
  await from.getByRole('radio', { name: 'Karta' }).click()
  await to.getByRole('radio', { name: 'Karta' }).click()

  await expect(sheet.getByRole('alert')).toHaveText(
    'Choose two different accounts.',
  )
  const save = sheet.getByRole('button', { name: /Save transfer/ })
  await expect(save).toBeDisabled()

  await to.getByRole('radio', { name: 'Fond' }).click()
  await expect(sheet.getByRole('alert')).toBeHidden()
  await expect(save).toBeEnabled()
})

test('Undo removes the entry right after saving (AC-3)', async ({ page }) => {
  const sheet = await openQuickAdd(page, '/transactions')
  await typeAmount(sheet, '777')
  await chooseCategory(sheet, 'Doprava')
  await sheet.getByRole('button', { name: /Save expense/ }).click()
  const list = page.getByRole('main')
  await expect(list.getByText(/777\sKč/)).toBeVisible()

  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click()
  // The same toast says what Undo did; focus stays in it, on its close button.
  await expect(page.getByRole('status')).toContainText('Undone')
  await expect(
    page.getByRole('status').getByRole('button', { name: 'Close' }),
  ).toBeFocused()
  await expect(list.getByText(/777\sKč/)).toHaveCount(0)
})

test('editing and deleting update the list and the balance (AC-3)', async ({
  page,
}) => {
  await page.goto('/transactions')
  await page.getByRole('button', { name: /Pečivo/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Edit transaction' })
  // 50 Kč → 500 Kč
  await sheet.getByRole('button', { name: '0', exact: true }).click()
  await sheet.getByRole('button', { name: /Save changes/ }).click()
  await expect(page.getByRole('status')).toContainText('Changes saved')
  await expect(
    page.getByRole('button', { name: /Pečivo.*500\sKč/ }),
  ).toBeVisible()

  // The bank account started at 50 000 Kč and now has the 500 Kč expense.
  await page.goto('/accounts')
  await expect(
    page.getByRole('link', { name: /Běžný účet.*49\s500\sKč/ }),
  ).toBeVisible()

  await page.goto('/transactions')
  await page.getByRole('button', { name: /Pečivo/ }).click()
  await page
    .getByRole('dialog', { name: 'Edit transaction' })
    .getByRole('button', { name: 'Delete transaction' })
    .click()
  await expect(page.getByRole('status')).toContainText('Deleted 500 Kč')
  await expect(page.getByRole('button', { name: /Pečivo/ })).toHaveCount(0)

  // Undo brings the deleted entry back.
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: /Pečivo/ })).toBeVisible()
})

test('creates a missing category during entry without leaving it (AC-4)', async ({
  page,
}) => {
  const sheet = await openQuickAdd(page)
  await typeAmount(sheet, '45')
  // With a category already chosen, so the entry itself could be saved.
  await chooseCategory(sheet, 'Doprava')
  await categoryField(sheet).getByRole('button').click()
  await page.getByRole('searchbox').fill('Káva')
  await page.getByRole('button', { name: 'New: “Káva”' }).click()
  await expect(sheet.getByLabel('Name of the new category')).toHaveValue('Káva')
  const icons = sheet.getByRole('group', { name: 'Icon' })
  await expect(icons.getByRole('radio', { name: 'Tag' })).toBeChecked()
  // Enter in the search for one does nothing.
  const search = icons.getByRole('searchbox', { name: 'Search icons' })
  await search.fill('coffee')
  await search.press('Enter')
  await expect(sheet.getByLabel('Name of the new category')).toBeVisible()
  // Enter on an icon adds the category; it does not save the entry.
  await icons.getByRole('radio', { name: 'Cup' }).check()
  await page.keyboard.press('Enter')
  await expect(
    categoryField(sheet).getByRole('button', { name: /^Káva/ }),
  ).toBeVisible()
  await sheet.getByRole('button', { name: /Save expense/ }).click()
  await expect(page.getByRole('status')).toContainText('Saved 45 Kč · Káva')

  await page.goto('/categories')
  await page.getByRole('button', { name: 'Káva' }).click()
  await expect(
    page.getByRole('dialog').getByRole('radio', { name: 'Cup' }),
  ).toBeChecked()
})

for (const { device, width, height } of [
  { device: 'a phone', width: 390, height: 844 },
  { device: 'a computer', width: 1280, height: 900 },
])
  test(`keys in the list of main categories stay in it on ${device} (MON-102)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    const sheet = await openQuickAdd(page)
    await categoryField(sheet).getByRole('button').click()
    await page.getByRole('button', { name: 'New category' }).click()
    const name = sheet.getByLabel('Name of the new category')
    await name.fill('Parkování')
    const main = sheet.getByLabel('Belongs under')
    const isOpen = () => main.evaluate((list) => list.matches(':open'))

    // Escape closes only the list.
    await main.focus()
    await page.keyboard.press('Space')
    await expect.poll(isOpen).toBe(true)
    await page.keyboard.press('Escape')
    await expect.poll(isOpen).toBe(false)
    await expect(name).toHaveValue('Parkování')

    // Enter chooses in the list, and does not add the category yet.
    await page.keyboard.press('Space')
    await expect.poll(isOpen).toBe(true)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect.poll(isOpen).toBe(false)
    await expect(main).not.toHaveValue('')
    await expect(name).toHaveValue('Parkování')
  })

test('typing digits and Enter save on a computer', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const sheet = await openQuickAdd(page)
  await page.keyboard.type('12.5')
  await chooseCategory(sheet, 'Jídlo')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toContainText('Saved 12.50 Kč · Jídlo')
})

for (const { device, width, height } of [
  { device: 'a phone', width: 390, height: 844 },
  { device: 'a computer', width: 1280, height: 900 },
])
  test(`the category search works with the keyboard alone on ${device} (MON-102)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    const sheet = await openQuickAdd(page)
    await typeAmount(sheet, '12')
    await sheet.getByLabel('What (optional)').fill('Kept')
    const field = categoryField(sheet)
    const open = field.getByRole('button', { name: 'Search categories' })
    const search = page.getByRole('searchbox', { name: 'Search categories' })

    // Escape goes back to the form, not out of it.
    await open.focus()
    await page.keyboard.press('Enter')
    await expect(search).toBeFocused()
    await page.keyboard.type('5')
    await page.keyboard.press('Escape')
    await searchClosed(sheet)
    await expect(open).toBeFocused()

    // Case and accents do not matter, and nothing found chooses nothing.
    await page.keyboard.press('Enter')
    await expect(search).toHaveValue('')
    await page.keyboard.type('xyz')
    await expect(
      field.getByRole('group', { name: 'No category found' }),
    ).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(search).toBeFocused()
    await search.fill('JID')
    await expect(field.getByRole('button', { name: /^New: / })).toBeVisible()
    await search.fill('jidlo')
    await expect(field.getByRole('button', { name: /^New: / })).toHaveCount(0)
    await page.keyboard.press('Enter')
    await searchClosed(sheet)
    await expect(field.getByRole('button', { name: /^Jídlo/ })).toBeVisible()

    // The 5 went to the search only; the rest is as it was, and Enter saves now.
    await expect(sheet.getByLabel('What (optional)')).toHaveValue('Kept')
    await expect(field).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('status')).toContainText('Saved 12 Kč')
  })

test('a click elsewhere in the form closes the search on a computer', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const sheet = await openQuickAdd(page)
  const field = categoryField(sheet)
  await field.getByRole('button').click()
  // Under the field, all of it above the form's foot.
  const all = field.getByRole('button', { name: 'New category' })
  await expect(all).toBeInViewport({ ratio: 1 })
  const save = sheet.getByRole('button', { name: /Save expense/ })
  const [list, foot] = [await all.boundingBox(), await save.boundingBox()]
  expect(list!.y + list!.height).toBeLessThan(foot!.y)

  await sheet.getByRole('radio', { name: 'Yesterday' }).click()
  await expect(sheet.getByRole('radio', { name: 'Yesterday' })).toBeChecked()
  await expect(page.getByRole('searchbox')).toBeHidden()
})
