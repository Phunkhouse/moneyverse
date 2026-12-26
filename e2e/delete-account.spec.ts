import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { categoryField } from './entry.ts'
import { E2E_STATE_DELETING } from './env.ts'

// MON-67 with an invented user. An archived account has 450 Kč spent from it and 2 000 Kč moved to
// one that stays. A retry deletes the next pair, because deleting has no way back.
test.use({ storageState: E2E_STATE_DELETING })

const accessible = async (page: Page) => {
  // Contrast is measured on the settled sheet; endless animations never end (`a11y.spec.ts`).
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

test('an archived account is deleted with its history', async ({ page }, {
  retry,
}) => {
  const attempt = retry + 1
  const [staying, going] = [`Nový účet ${attempt}`, `Zrušený účet ${attempt}`]
  const main = page.getByRole('main')
  const edit = page.getByRole('dialog', { name: 'Edit account' })

  // An active account offers no deletion.
  await page.goto('/accounts')
  await main.getByRole('link', { name: new RegExp(`^${staying}`) }).click()
  await page.getByRole('button', { name: 'Edit account' }).click()
  await expect(edit.getByRole('button', { name: 'Archive' })).toBeVisible()
  await expect(
    edit.getByRole('button', { name: 'Delete account' }),
  ).toHaveCount(0)

  await page.goto('/accounts')
  await main.getByRole('group').getByText('Archived').click()
  await main.getByRole('link', { name: new RegExp(`^${going}`) }).click()
  await page.getByRole('button', { name: 'Edit account' }).click()
  await edit.getByRole('button', { name: 'Delete account' }).click()

  const question = page.getByRole('dialog', { name: 'Delete account?' })
  await expect(question.getByText(/with 1 transaction\./)).toBeVisible()
  await expect(question.getByText(/^1 transfer .* stays there/)).toBeVisible()
  await accessible(page)
  const name = question.getByLabel(`Type “${going}” to confirm`)
  const confirm = question.getByRole('button', { name: 'Delete account' })
  await name.fill('Zrušený')
  await confirm.click()
  await expect(
    question.getByText('This isn’t the account’s name.'),
  ).toBeVisible()
  await name.fill(going.toLowerCase())
  await confirm.click()

  await expect(page).toHaveURL(/\/accounts$/)
  await expect(main.getByText(staying)).toBeVisible()
  await expect(main.getByText(going)).toHaveCount(0)

  // Quick add no longer finds what was bought from it, without a page load (MON-105).
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
    .click()
  const entry = page.getByRole('dialog', { name: 'New transaction' })
  const what = categoryField(entry)
  await what.getByRole('button').first().click()
  await what.getByRole('searchbox').fill(`Nákup ${attempt}`)
  await expect(what.getByText(/^Nothing found/).first()).toBeVisible()
  await expect(
    what.getByRole('button', { name: new RegExp(`^Nákup ${attempt}`) }),
  ).toHaveCount(0)

  // Its spending is gone; the transfer stays with the other account, whose balance is the same.
  await page.goto('/transactions')
  await expect(main.getByText(`Přesun ${attempt}`)).toBeVisible()
  await expect(main.getByText(`Nákup ${attempt}`)).toHaveCount(0)
  await expect(main.getByText(going)).toHaveCount(0)
  await page.goto('/accounts')
  await main.getByRole('link', { name: new RegExp(`^${staying}`) }).click()
  await expect(
    main.getByText('12 000 Kč', { exact: true }).first(),
  ).toBeVisible()

  // The transfer can only be deleted, and there is no Undo.
  await main
    .getByRole('button', { name: new RegExp(`^Přesun ${attempt}`) })
    .click()
  const transfer = page.getByRole('dialog', { name: 'Transfer' })
  await expect(transfer.getByText('Deleted account')).toBeVisible()
  await expect(transfer.getByRole('textbox')).toHaveCount(0)
  await accessible(page)
  await transfer.getByRole('button', { name: 'Delete transaction' }).click()
  await expect(transfer).toBeHidden()
  await expect(page.getByText(/^Deleted 2\s000/).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  await expect(
    main.getByText('10 000 Kč', { exact: true }).first(),
  ).toBeVisible()
})
