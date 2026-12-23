import { expect, test } from '@playwright/test'
import { E2E_STATE_CURRENCY } from './env.ts'

// A category's icon (R-26): chosen with the name, and changed later.
// Not the main user: the export test counts that one's categories.
test.use({ storageState: E2E_STATE_CURRENCY })

test('a category gets an icon, and the icon can be changed', async ({
  page,
}) => {
  await page.goto('/categories')
  await page.getByRole('button', { name: 'Add category' }).click()
  const add = page.getByRole('dialog', { name: 'New category' })
  // Until one is chosen, the icon follows the kind.
  await expect(add.getByRole('radio', { name: 'Tag' })).toBeChecked()
  await add.getByRole('radio', { name: 'Income' }).check()
  await expect(add.getByRole('radio', { name: 'Banknote' })).toBeChecked()
  await add.getByRole('radio', { name: 'Spending' }).check()
  await add.getByRole('radio', { name: 'Ticket' }).check()

  // A problem with the name keeps the icon.
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true')
  await expect(add.getByRole('radio', { name: 'Ticket' })).toBeChecked()

  await add.getByLabel('Name').fill('Divadlo')
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add).toBeHidden()

  const row = page.getByRole('button', { name: 'Divadlo' })
  const edit = page.getByRole('dialog', { name: 'Edit category' })
  await row.click()
  await expect(edit.getByRole('radio', { name: 'Ticket' })).toBeChecked()
  await edit.getByRole('radio', { name: 'Heart' }).check()
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()

  await page.reload()
  await row.click()
  await expect(edit.getByRole('radio', { name: 'Heart' })).toBeChecked()
})

test('all icons are one choice, with Save always in view', async ({ page }) => {
  await page.goto('/categories')
  await page.getByRole('button', { name: 'Add category' }).click()
  const add = page.getByRole('dialog', { name: 'New category' })
  const icon = (name: string) => add.getByRole('radio', { name, exact: true })
  const save = add.getByRole('button', { name: 'Save' })
  await expect(add.getByRole('group', { name: 'Icon' })).toBeVisible()
  await expect(save).toBeInViewport({ ratio: 1 })

  // Arrow keys go on from one group to the next, and only one icon is ever chosen.
  await icon('Repeat').check()
  await icon('Repeat').press('ArrowRight')
  await expect(icon('Shopping cart')).toBeChecked()
  await expect(icon('Shopping cart')).toBeFocused()
  await expect(
    add.getByRole('group', { name: 'Icon' }).locator('input:checked'),
  ).toHaveCount(1)

  // From the last icon, saving without a name goes back up to it.
  await icon('Three dots').check()
  await expect(save).toBeInViewport({ ratio: 1 })
  await save.click()
  await expect(add.getByLabel('Name')).toBeFocused()
  await expect(add.getByLabel('Name')).toBeInViewport()
  await expect(icon('Three dots')).toBeChecked()

  await icon('Paw').check()
  await add.getByLabel('Name').fill('Mazlíčci')
  await save.click()
  await expect(add).toBeHidden()
  await page.getByRole('button', { name: 'Mazlíčci' }).click()
  await expect(
    page.getByRole('dialog').getByRole('radio', { name: 'Paw' }),
  ).toBeChecked()
})

test('an icon is found by its name or a related word', async ({ page }) => {
  await page.goto('/categories')
  await page.getByRole('button', { name: 'Add category' }).click()
  const add = page.getByRole('dialog', { name: 'New category' })
  const icons = add.getByRole('group', { name: 'Icon' })
  const search = icons.getByRole('searchbox', { name: 'Search icons' })
  await search.click()
  const place = await search.boundingBox()
  await search.fill('rent')
  await expect(icons.getByRole('radio', { name: 'Key' })).toBeVisible()
  await expect(icons.getByRole('radio', { name: 'Cup' })).toHaveCount(0)
  // With few icons left, the search stays where it was.
  expect((await search.boundingBox())!.y).toBeCloseTo(place!.y, 0)
  await icons.getByRole('radio', { name: 'Key' }).check()

  // Enter in the search does not save the form, and an icon out of sight stays chosen.
  await search.fill('xyz')
  await expect(icons.getByRole('status')).toHaveText(/No icon matches/)
  await search.press('Enter')
  await expect(add.getByLabel('Name')).not.toHaveAttribute(
    'aria-invalid',
    'true',
  )
  await search.fill('')
  await expect(icons.getByRole('radio', { name: 'Key' })).toBeChecked()

  // The tiles that came back are out of the form too: a failed save keeps the choice.
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add.getByLabel('Name')).toBeFocused()
  await expect(icons.getByRole('radio', { name: 'Key' })).toBeChecked()
})
