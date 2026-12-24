import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { categoryField, searchClosed } from './entry.ts'
import { E2E_STATE_SUBCATEGORIES } from './env.ts'

// Categories one level deep (R-32, ADR 0014), on a ledger of their own from global-setup.ts.
test.use({ storageState: E2E_STATE_SUBCATEGORIES })

const noViolations = async (page: Page) => {
  // As in a11y.spec.ts: without what scrolling drives, or a hidden spinner that never ends.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.timeline !== document.timeline ||
          a.effect?.getTiming().iterations === Infinity ||
          a.playState !== 'running',
      ),
  )
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])
}

/** The list item of a main category, with its subcategories. */
const group = (page: Page, main: string) =>
  page
    .getByRole('main')
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: main, exact: true }) })
    .first()

test('a category is added under a main one, moved, and made a main one', async ({
  page,
}) => {
  await page.goto('/categories')
  await page.getByRole('button', { name: 'Add category' }).click()
  const add = page.getByRole('dialog', { name: 'New category' })
  const under = add.getByLabel('Belongs under')
  await under.selectOption('Zdraví')
  // The main category's icon, until another is chosen.
  await expect(add.getByRole('radio', { name: 'Heart' })).toBeChecked()

  // A problem with the name keeps the choice, on screen as well.
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add.getByLabel('Name')).toHaveAttribute('aria-invalid', 'true')
  await expect(under.locator('option:checked')).toHaveText('Zdraví')
  await add.getByLabel('Name').fill('Lékárna')
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add).toBeHidden()
  const pharmacy = page.getByRole('button', { name: 'Lékárna' })
  await expect(
    group(page, 'Zdraví').getByRole('button', { name: 'Lékárna' }),
  ).toBeVisible()

  const edit = page.getByRole('dialog', { name: 'Edit category' })
  await pharmacy.click()
  await edit.getByLabel('Belongs under').selectOption('Dárky')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()
  await expect(
    group(page, 'Dárky').getByRole('button', { name: 'Lékárna' }),
  ).toBeVisible()

  // One with subcategories stays a main one.
  await group(page, 'Dárky').getByRole('button', { name: 'Dárky' }).click()
  await expect(edit.getByText('It has subcategories')).toBeVisible()
  await expect(edit.getByLabel('Belongs under')).toHaveCount(0)
  await noViolations(page)
  await page.keyboard.press('Escape')
  await expect(edit).toBeHidden()

  await pharmacy.click()
  await edit
    .getByLabel('Belongs under')
    .selectOption('None, it’s a main category')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()
  await expect(
    group(page, 'Dárky').getByRole('button', { name: 'Lékárna' }),
  ).toHaveCount(0)
  await expect(group(page, 'Lékárna')).toBeVisible()
})

test('a main category is archived and restored with its subcategories', async ({
  page,
}) => {
  await page.goto('/categories')
  const edit = page.getByRole('dialog', { name: 'Edit category' })
  const archived = page.getByRole('group').filter({ hasText: 'Archived' })

  await page.getByRole('button', { name: 'Auto', exact: true }).click()
  await edit.getByRole('button', { name: 'Archive', exact: true }).click()
  await expect(
    edit.getByText('This also archives 2 subcategories'),
  ).toBeVisible()
  await edit.getByRole('button', { name: 'Archive all' }).click()
  await expect(edit).toBeHidden()

  await archived.getByText('Archived').click()
  await archived.getByRole('button', { name: 'Auto · Benzín' }).click()
  await expect(edit.getByText('with its main category Auto')).toBeVisible()
  await expect(edit.getByRole('button', { name: 'Restore' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(edit).toBeHidden()

  await archived.getByRole('button', { name: /^Auto(?! ·)/ }).click()
  await edit.getByRole('button', { name: 'Restore' }).click()
  await expect(edit).toBeHidden()
  await expect(
    group(page, 'Auto').getByRole('button', { name: 'Benzín' }),
  ).toBeVisible()
})

test('an entry goes to a subcategory, found under its main one', async ({
  page,
}) => {
  await page.goto('/transactions')
  const open = page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
  await expect(open).not.toHaveAttribute('aria-disabled', 'true')
  await open.click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  await sheet.getByRole('button', { name: '7', exact: true }).click()
  const field = categoryField(sheet)
  await field.getByRole('button').click()
  await field.getByRole('button', { name: 'All categories' }).click()
  await expect(
    field
      .getByRole('group', { name: 'Jídlo' })
      .getByRole('button', { name: 'Restaurace' }),
  ).toBeVisible()
  await expect(
    field
      .getByRole('group', { name: 'Doprava' })
      .getByRole('button', { name: 'Ostatní' }),
  ).toBeVisible()
  await noViolations(page)

  // A new one, made on the spot under a main category.
  await field.getByRole('button', { name: 'New category' }).click()
  await sheet.getByLabel('Name of the new category').fill('Train')
  await sheet.getByLabel('Belongs under').selectOption('Doprava')
  await noViolations(page)
  await sheet.getByRole('button', { name: 'Add', exact: true }).click()
  await searchClosed(sheet)
  await field.getByRole('button', { name: 'Train in Doprava' }).click()

  // The main one's name finds it too.
  await page.getByRole('searchbox').fill('doprava')
  await field.getByRole('button', { name: 'Ostatní in Doprava' }).click()
  await searchClosed(sheet)
  await sheet.getByRole('button', { name: /Save expense/ }).click()

  await expect(page.getByRole('status')).toContainText('Doprava · Ostatní')
  await expect(
    page.getByRole('main').getByRole('button', { name: /Doprava · Ostatní/ }),
  ).toBeVisible()

  // Next time it is among the first ones, by its short name.
  await open.click()
  await field.getByRole('button').click()
  await expect(
    field.getByRole('group', { name: 'Recent' }).getByRole('button').first(),
  ).toHaveAccessibleName(/Ostatní$/)
})

test('a subcategory takes its main category’s colour, or has its own', async ({
  page,
}) => {
  // Names of its own: other browsers and a retry share the user.
  const run = Date.now()
  const [main, sub] = [`Barvy ${run}`, `Odstín ${run}`]
  await page.goto('/categories')
  const row = (name: string) =>
    page.getByRole('main').getByRole('button', { name, exact: true })
  const colorOf = (name: string) =>
    row(name)
      .locator('[style*="--tint"]')
      .first()
      .evaluate((spot) =>
        (spot as HTMLElement).style.getPropertyValue('--tint'),
      )

  await page.getByRole('button', { name: 'Add category' }).click()
  const add = page.getByRole('dialog', { name: 'New category' })
  const same = add.getByRole('switch', { name: /^Same colour as/ })
  await expect(same).toHaveCount(0)
  // The icon's colour, until one is chosen; a failed save keeps the choice.
  await expect(add.getByRole('radio', { name: 'Sage' })).toBeChecked()
  await add.getByRole('radio', { name: 'Teal' }).click()
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add.getByLabel('Name')).toBeFocused()
  await expect(add.getByRole('radio', { name: 'Teal' })).toBeChecked()
  await add.getByLabel('Name').fill(main)
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add).toBeHidden()
  expect(await colorOf(main)).toBe('var(--teal)')

  // A new subcategory follows it, also after a failed save.
  await page.getByRole('button', { name: 'Add category' }).click()
  await add.getByLabel('Belongs under').selectOption(main)
  await expect(same).toBeChecked()
  await expect(add.getByRole('radio', { name: 'Teal' })).toBeChecked()
  await noViolations(page)
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add.getByLabel('Name')).toBeFocused()
  await expect(same).toBeChecked()
  await add.getByLabel('Name').fill(sub)
  await add.getByRole('button', { name: 'Save' }).click()
  await expect(add).toBeHidden()
  expect(await colorOf(sub)).toBe('var(--teal)')

  const edit = page.getByRole('dialog', { name: 'Edit category' })
  const color = async (name: string, choose: () => Promise<void>) => {
    await row(name).click()
    await choose()
    await edit.getByRole('button', { name: 'Save' }).click()
    await expect(edit).toBeHidden()
  }
  await color(main, () => edit.getByRole('radio', { name: 'Indigo' }).click())
  await expect.poll(() => colorOf(sub)).toBe('var(--indigo)')

  // One of its own turns the switch off, and stays when the main one changes.
  const editSame = edit.getByRole('switch', { name: `Same colour as ${main}` })
  await color(sub, async () => {
    await edit.getByRole('radio', { name: 'Pink' }).click()
    await expect(editSame).not.toBeChecked()
  })
  await expect.poll(() => colorOf(sub)).toBe('var(--rose)')
  await color(main, () => edit.getByRole('radio', { name: 'Olive' }).click())
  await expect.poll(() => colorOf(main)).toBe('var(--olive)')
  expect(await colorOf(sub)).toBe('var(--rose)')

  await color(sub, () => editSame.click())
  await expect.poll(() => colorOf(sub)).toBe('var(--olive)')
})
