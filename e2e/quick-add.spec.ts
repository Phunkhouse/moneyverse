import { expect, test, type Page } from '@playwright/test'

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

test('saves an expense in two taps after the amount, with account and date pre-filled (AC-1)', async ({
  page,
}) => {
  const sheet = await openQuickAdd(page, '/transactions')
  await typeAmount(sheet, '129')
  // Pre-filled: the account used last and today.
  await expect(sheet.getByRole('radio', { name: 'Karta' })).toBeChecked()
  await expect(sheet.getByRole('radio', { name: 'Today' })).toBeChecked()
  // Tap 1: the category. Tap 2: save.
  await sheet.getByRole('radio', { name: 'Jídlo' }).click()
  await sheet.getByRole('button', { name: /Save expense/ }).click()

  await expect(page.getByRole('status')).toContainText('Saved 129 Kč · Jídlo')
  await expect(sheet).toBeHidden()
  const list = page.getByRole('main')
  await expect(
    list.getByRole('button', { name: /Jídlo.*129\sKč/ }).first(),
  ).toBeVisible()
})

// Entry speed (RK-3): the keypad, the first categories and saving need no scrolling on a phone, and
// choosing a category moves nothing under the finger.
test('the keypad, categories and save button are in view on opening', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const sheet = await openQuickAdd(page)
  const food = sheet.getByRole('radio', { name: 'Jídlo' })
  const save = sheet.getByRole('button', { name: /Save expense/ })
  await expect(
    sheet.getByRole('button', { name: '0', exact: true }),
  ).toBeInViewport({ ratio: 1 })
  await expect(food).toBeInViewport({ ratio: 1 })
  await expect(save).toBeInViewport({ ratio: 1 })

  // Places inside the sheet, which its opening slide does not change.
  const places = () =>
    sheet
      .getByRole('radiogroup', { name: 'Category' })
      .getByRole('radio')
      .evaluateAll((radios) =>
        radios.map(({ parentElement: chip }) => [
          chip!.offsetLeft,
          chip!.offsetTop,
          chip!.offsetWidth,
        ]),
      )
  const before = await places()
  await food.click()
  await expect(food).toBeChecked()
  expect(await places()).toEqual(before)
})

// Another day comes from the date field's calendar: neither Dnes nor Včera is chosen then, and a
// cleared field saves nothing until a day is chosen again.
test('a day from the calendar replaces Today and Yesterday', async ({
  page,
}) => {
  const sheet = await openQuickAdd(page)
  await typeAmount(sheet, '42')
  await sheet.getByRole('radio', { name: 'Jídlo' }).click()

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
  await sheet.getByRole('radio', { name: 'Doprava' }).click()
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
    page.getByRole('link', { name: /Běžný účet.*49,500\sKč/ }),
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
  await sheet.getByRole('radio', { name: 'Doprava' }).click()
  await sheet.getByRole('button', { name: '+ New' }).click()
  await sheet.getByLabel('Name of the new category').fill('Káva')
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
  await expect(sheet.getByRole('radio', { name: 'Káva' })).toBeChecked()
  await sheet.getByRole('button', { name: /Save expense/ }).click()
  await expect(page.getByRole('status')).toContainText('Saved 45 Kč · Káva')

  await page.goto('/categories')
  await page.getByRole('button', { name: 'Káva' }).click()
  await expect(
    page.getByRole('dialog').getByRole('radio', { name: 'Cup' }),
  ).toBeChecked()
})

test('typing digits and Enter save on a computer', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const sheet = await openQuickAdd(page)
  await page.keyboard.type('12.5')
  await sheet.getByRole('radio', { name: 'Jídlo' }).click()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toContainText('Saved 12.50 Kč · Jídlo')
})
