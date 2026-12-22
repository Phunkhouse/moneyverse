import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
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
  await page.goto('/kategorie')
  await page.getByRole('button', { name: 'Přidat kategorii' }).click()
  const add = page.getByRole('dialog', { name: 'Nová kategorie' })
  const under = add.getByLabel('Patří pod')
  await under.selectOption('Zdraví')
  // The main category's icon, until another is chosen.
  await expect(add.getByRole('radio', { name: 'Srdce' })).toBeChecked()

  // A problem with the name keeps the choice, on screen as well.
  await add.getByRole('button', { name: 'Uložit' }).click()
  await expect(add.getByLabel('Název')).toHaveAttribute('aria-invalid', 'true')
  await expect(under.locator('option:checked')).toHaveText('Zdraví')
  await add.getByLabel('Název').fill('Lékárna')
  await add.getByRole('button', { name: 'Uložit' }).click()
  await expect(add).toBeHidden()
  const pharmacy = page.getByRole('button', { name: 'Lékárna' })
  await expect(
    group(page, 'Zdraví').getByRole('button', { name: 'Lékárna' }),
  ).toBeVisible()

  const edit = page.getByRole('dialog', { name: 'Upravit kategorii' })
  await pharmacy.click()
  await edit.getByLabel('Patří pod').selectOption('Dárky')
  await edit.getByRole('button', { name: 'Uložit' }).click()
  await expect(edit).toBeHidden()
  await expect(
    group(page, 'Dárky').getByRole('button', { name: 'Lékárna' }),
  ).toBeVisible()

  // One with subcategories stays a main one.
  await group(page, 'Dárky').getByRole('button', { name: 'Dárky' }).click()
  await expect(edit.getByText('Má podkategorie')).toBeVisible()
  await expect(edit.getByLabel('Patří pod')).toHaveCount(0)
  await noViolations(page)
  await page.keyboard.press('Escape')
  await expect(edit).toBeHidden()

  await pharmacy.click()
  await edit.getByLabel('Patří pod').selectOption('Žádnou, je hlavní')
  await edit.getByRole('button', { name: 'Uložit' }).click()
  await expect(edit).toBeHidden()
  await expect(
    group(page, 'Dárky').getByRole('button', { name: 'Lékárna' }),
  ).toHaveCount(0)
  await expect(group(page, 'Lékárna')).toBeVisible()
})

test('a main category is archived and restored with its subcategories', async ({
  page,
}) => {
  await page.goto('/kategorie')
  const edit = page.getByRole('dialog', { name: 'Upravit kategorii' })
  const archived = page.getByRole('group').filter({ hasText: 'Archivované' })

  await page.getByRole('button', { name: 'Auto', exact: true }).click()
  await edit.getByRole('button', { name: 'Archivovat', exact: true }).click()
  await expect(edit.getByText('Archivují se i 2 podkategorie')).toBeVisible()
  await edit.getByRole('button', { name: 'Archivovat vše' }).click()
  await expect(edit).toBeHidden()

  await archived.getByText('Archivované').click()
  await archived.getByRole('button', { name: 'Auto · Benzín' }).click()
  await expect(edit.getByText('s hlavní kategorií Auto')).toBeVisible()
  await expect(edit.getByRole('button', { name: 'Obnovit' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(edit).toBeHidden()

  await archived.getByRole('button', { name: /^Auto(?! ·)/ }).click()
  await edit.getByRole('button', { name: 'Obnovit' }).click()
  await expect(edit).toBeHidden()
  await expect(
    group(page, 'Auto').getByRole('button', { name: 'Benzín' }),
  ).toBeVisible()
})

test('an entry goes to a subcategory, found under its main one', async ({
  page,
}) => {
  await page.goto('/transakce')
  const open = page
    .getByRole('navigation')
    .getByRole('button', { name: 'Přidat transakci' })
  await expect(open).not.toHaveAttribute('aria-disabled', 'true')
  await open.click()
  const sheet = page.getByRole('dialog', { name: 'Nová transakce' })
  await sheet.getByRole('button', { name: '7', exact: true }).click()
  await sheet.getByRole('button', { name: 'Další…' }).click()
  const transport = sheet.getByRole('radiogroup', { name: 'Doprava' })
  const food = sheet.getByRole('radiogroup', { name: 'Jídlo' })
  await food.getByRole('radio', { name: 'Restaurace' }).click()
  await transport.getByRole('radio', { name: 'Ostatní' }).click()
  // One choice across the groups.
  await expect(
    sheet.getByRole('radio', { name: 'Restaurace' }),
  ).not.toBeChecked()
  await noViolations(page)

  // A new one, made on the spot under a main category.
  await sheet.getByRole('button', { name: '+ Nová' }).click()
  await sheet.getByLabel('Název nové kategorie').fill('Vlak')
  await sheet.getByLabel('Patří pod').selectOption('Doprava')
  await sheet.getByRole('button', { name: 'Přidat', exact: true }).click()
  await expect(transport.getByRole('radio', { name: 'Vlak' })).toBeChecked()
  await transport.getByRole('radio', { name: 'Ostatní' }).click()
  await sheet.getByRole('button', { name: /Uložit výdaj/ }).click()

  await expect(page.getByRole('status')).toContainText('Doprava · Ostatní')
  await expect(
    page.getByRole('main').getByRole('button', { name: /Doprava · Ostatní/ }),
  ).toBeVisible()

  // Next time it is among the first ones, by its short name.
  await open.click()
  await expect(
    sheet
      .getByRole('radiogroup', { name: 'Kategorie' })
      .getByRole('radio')
      .first(),
  ).toHaveAccessibleName(/Ostatní$/)
})
