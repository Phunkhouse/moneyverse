import { expect, test, type Page } from '@playwright/test'
import { expectAccessible, settled } from './axe.ts'
import { categoryField, chooseCategory, searchClosed } from './entry.ts'

// AC-1 and AC-3 on a phone-sized screen, against invented data from global-setup.ts.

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
    await sheet.getByLabel('Description (optional)').fill('Kept')
    const field = categoryField(sheet)
    const open = field.getByRole('button', { name: 'Search, e.g. Albert' })
    const search = page.getByRole('searchbox', {
      name: 'Search descriptions and categories',
    })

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
      field.getByText('Nothing found for “xyz”.').last(),
    ).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(search).toBeFocused()
    await search.fill('JIDLO')
    // Categories are added on their own page only (MON-113).
    await expect(field.getByRole('button', { name: /New/ })).toHaveCount(0)
    await page.keyboard.press('Enter')
    await searchClosed(sheet)
    await expect(field.getByRole('button', { name: /^Jídlo/ })).toBeVisible()

    // The 5 went to the search only; the rest is as it was, and Enter saves now.
    await expect(sheet.getByLabel('Description (optional)')).toHaveValue('Kept')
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
  const all = field.getByRole('group', { name: 'Recent categories' })
  await expect(all).toBeInViewport({ ratio: 1 })
  const save = sheet.getByRole('button', { name: /Save expense/ })
  const [list, foot] = [await all.boundingBox(), await save.boundingBox()]
  expect(list!.y + list!.height).toBeLessThan(foot!.y)

  await sheet.getByRole('radio', { name: 'Yesterday' }).click()
  await expect(sheet.getByRole('radio', { name: 'Yesterday' })).toBeChecked()
  await expect(page.getByRole('searchbox')).toBeHidden()
})

test('works out an amount with the calculator, and saves the result only (R-37)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const sheet = await openQuickAdd(page, '/transactions')
  const key = (name: string) => sheet.getByRole('button', { name, exact: true })
  const calculator = key('Calculator')
  const amount = sheet.getByRole('paragraph').filter({ hasText: 'Amount: ' })
  await expect(key('Minus')).toHaveCount(0)
  // A tap while the sheet still slides in would scroll it.
  await settled(page)
  await typeAmount(sheet, '600')
  await calculator.click()
  await expect(calculator).toHaveAttribute('aria-pressed', 'true')
  await settled(page)

  // The first sign and a longer calculation move no key under the finger.
  const top = async () => (await key('7').boundingBox())!.y
  const before = await top()
  await key('Minus').click()
  await typeAmount(sheet, '200')
  await key('Minus').click()
  await typeAmount(sheet, '100')
  await expect(sheet.getByText('600 − 200 − 100')).toBeVisible()
  await expect(amount).toHaveText(/300\sKč/)
  for (let i = 0; i < 9; i++) {
    await key('Plus').click()
    await typeAmount(sheet, '1000')
  }
  await expect(amount).toHaveText(/9\s300\sKč/)
  expect(await top()).toBe(before)
  // Nor does a result so long that its digits are smaller.
  await key('Times').click()
  await typeAmount(sheet, '9000')
  await expect(amount).toHaveText(/9\s008\s300\sKč/)
  expect(await top()).toBe(before)
  for (let i = 0; i < 5; i++) await key('Delete digit').click()
  await expect(key('0')).toBeInViewport({ ratio: 1 })
  await expect(
    sheet.getByRole('button', { name: /Save expense/ }),
  ).toBeInViewport({ ratio: 1 })
  await expectAccessible(page)

  // Nothing to save, and the button says why.
  await key('Divided by').click()
  await typeAmount(sheet, '0')
  await expect(key('Can’t divide by zero')).toBeDisabled()
  await key('Delete digit').click()
  await typeAmount(sheet, '1')
  await key('Minus').click()
  await typeAmount(sheet, '9999')
  await expect(key('The result must be more than zero')).toBeDisabled()
  for (let i = 0; i < 3; i++) await key('Delete digit').click()

  // Closed, the result is the amount, which the keypad goes on with.
  await calculator.click()
  await expect(key('Minus')).toHaveCount(0)
  await expect(amount).toHaveText(/9\s291\sKč/)
  await key('Delete digit').click()
  await chooseCategory(sheet, 'Jídlo')
  await sheet.getByRole('button', { name: /Save expense/ }).click()
  await expect(page.getByRole('status')).toContainText('Saved 929 Kč · Jídlo')

  // The next entry opens with the calculator closed.
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('status')).toContainText('Undone')
  const next = await openQuickAdd(page)
  await expect(
    next.getByRole('button', { name: 'Calculator' }),
  ).toHaveAttribute('aria-pressed', 'false')
})

test('typing a sign on a computer opens the calculator, and Enter saves', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const sheet = await openQuickAdd(page)
  const calculator = sheet.getByRole('button', { name: 'Calculator' })
  // Without an amount there is nothing to calculate with.
  await page.keyboard.type('-')
  await expect(calculator).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.type('600-200*2/3')
  await expect(calculator).toHaveAttribute('aria-pressed', 'true')
  await expect(sheet.getByText('600 − 200 × 2 ÷ 3')).toBeVisible()
  // In a text field a sign is only a sign.
  await sheet.getByLabel('Description (optional)').fill('1-1')
  await expect(sheet.getByText('600 − 200 × 2 ÷ 3')).toBeVisible()
  await chooseCategory(sheet, 'Jídlo')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toContainText('Saved 466.67 Kč · 1-1')
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('status')).toContainText('Undone')
})

test('a result too large to save shows no amount, and the button says so', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const sheet = await openQuickAdd(page)
  const amount = sheet.getByRole('paragraph').filter({ hasText: 'Amount: ' })
  const big = '999999999'
  await page.keyboard.type(`${big}*${big}*${big}`)
  await expect(
    sheet.getByRole('button', { name: 'The result is too large' }),
  ).toBeDisabled()
  await expect(amount).toHaveText(/^Amount: 0\sKč/)
  // As far below zero.
  for (let i = 0; i < 30; i++) await page.keyboard.press('Backspace')
  await page.keyboard.type(`1-${big}*${big}*${big}`)
  await expect(
    sheet.getByRole('button', { name: 'The result must be more than zero' }),
  ).toBeDisabled()
  await expect(amount).toHaveText(/^Amount: 0\sKč/)
})
