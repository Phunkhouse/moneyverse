import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { formatsFor } from '../src/ui/format.ts'
import { E2E_STATE_BUDGETS } from './env.ts'

const { formatMoney } = formatsFor('cs')

test.use({ storageState: E2E_STATE_BUDGETS })

const czk = (crowns: number) => formatMoney(crowns * 100, 'CZK')

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])
}

test('budgets are set, show what is over, and can be undone (R-14, AC-10)', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const sheet = page.getByRole('dialog', { name: 'Měsíční rozpočty' })
  const save = sheet.getByRole('button', { name: 'Uložit rozpočty' })

  await page.goto('/plan')
  await expect(main.getByText('Zatím žádné rozpočty')).toBeVisible()
  await main.getByRole('button', { name: 'Nastavit rozpočty' }).click()
  await sheet.getByLabel('Zábava').fill('-5')
  await save.click()
  await expect(sheet.getByText('Rozpočet nemůže být záporný.')).toBeVisible()
  await sheet.getByLabel('Zábava').fill('300')
  await expectAccessible(page)
  await save.click()
  await expect(sheet).toBeHidden()

  // Jídlo has no budget, so its 600 Kč stay out of the total.
  const fun = main.getByRole('button', { name: /^Zábava/ })
  await expect(fun).toContainText(`o ${czk(46)} přes`)
  await expect(main.getByText(`utraceno z ${czk(300)}`)).toBeVisible()
  await expect(
    main.getByText(`Utraceno ${czk(600)}. Do rozpočtu se nepočítá.`),
  ).toBeVisible()
  await page.goto('/')
  await expect(main.getByText('To je přes rozpočet o')).toBeVisible()
  await expect(main.getByText(`Mimo rozpočty: ${czk(600)}`)).toBeVisible()
  await expectAccessible(page)

  // A budget for Jídlo brings the total back under; Zábava alone is still over.
  await main.getByRole('link', { name: 'Rozpočty' }).click()
  await main.getByRole('button', { name: /^Jídlo/ }).click()
  await expect(sheet.getByLabel('Jídlo')).toBeFocused()
  await sheet.getByLabel('Jídlo').fill('5000')
  await save.click()
  await expect(sheet).toBeHidden()
  await expect(main.getByText(`utraceno z ${czk(5300)}`)).toBeVisible()
  await page.goto('/')
  await expect(main.getByText(`Zbývá ${czk(4354)}`)).toBeVisible()
  await expect(main.getByText(`o ${czk(46)} přes`)).toBeVisible()
  await expectAccessible(page)

  // Emptied, the budget ends; Undo returns it.
  await page.goto('/plan')
  await fun.click()
  await sheet.getByLabel('Zábava').fill('')
  await save.click()
  await expect(sheet).toBeHidden()
  await expect(main.getByText(`utraceno z ${czk(5000)}`)).toBeVisible()
  await page.getByRole('button', { name: 'Zpět' }).click()
  await expect(main.getByText(`utraceno z ${czk(5300)}`)).toBeVisible()
})
