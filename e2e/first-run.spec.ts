import { expect, test } from '@playwright/test'
import { E2E_STATE_FIRST } from './env.ts'

// Přehled before there is anything to show: the first steps, ticked off as they are done.
test.use({ storageState: E2E_STATE_FIRST })

test('the first steps lead to accounts, a budget and a recurring payment, and go away', async ({
  page,
}) => {
  const steps = page.locator('section', {
    has: page.getByRole('heading', { name: 'První kroky' }),
  })
  async function addAccount(name: string, type: string) {
    await page.getByRole('button', { name: 'Přidat účet' }).click()
    const sheet = page.getByRole('dialog', { name: 'Nový účet' })
    await sheet.getByLabel('Název').fill(name)
    await sheet.getByLabel('Typ').selectOption({ label: type })
    await sheet.getByRole('button', { name: 'Uložit' }).click()
    // Saving opens the new account's own page.
    await expect(page).toHaveURL(/\/ucty\/.+/)
    await page.goto('/')
  }

  await page.goto('/')
  await expect(
    page.getByText('Zatím tu nic není').filter({ visible: true }),
  ).toBeVisible()
  await expect(steps).toContainText('Hotovo 0 z 4')
  await steps.getByRole('link', { name: /Přidejte účty/ }).click()
  await expect(page).toHaveURL('/ucty')
  await addAccount('První účet', 'Běžný účet')

  await expect(steps).toContainText('Hotovo 1 z 4')
  await expect(
    page.getByText('Zatím 1 účet').filter({ visible: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Graf se začne plnit').filter({ visible: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Zatím žádné transakce').filter({ visible: true }),
  ).toBeVisible()
  await steps.getByRole('link', { name: /Přidejte investice/ }).click()
  await expect(page).toHaveURL('/ucty')
  await addAccount('První portfolio', 'Brokerský účet')

  await expect(
    page.getByText('Zatím 2 účty').filter({ visible: true }),
  ).toBeVisible()
  await expect(steps).toContainText('Hotovo 2 z 4')
  await steps.getByRole('link', { name: /Nastavte rozpočty/ }).click()
  await expect(page).toHaveURL('/plan')
  await page.getByRole('link', { name: 'Přidat kategorii' }).click()
  await expect(page).toHaveURL('/kategorie')
  await page.getByRole('button', { name: 'Přidat kategorii' }).click()
  const category = page.getByRole('dialog')
  await category.getByLabel('Název').fill('Jídlo')
  await category.getByRole('button', { name: 'Uložit' }).click()
  await expect(category).toBeHidden()
  await page.goto('/plan')
  await page.getByRole('button', { name: 'Nastavit rozpočty' }).click()
  await page.getByLabel('Jídlo').fill('4000')
  await page.getByRole('button', { name: 'Uložit rozpočty' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('/')
  await expect(steps).toContainText('Hotovo 3 z 4')
  await steps.getByRole('link', { name: /Přidejte pravidelné platby/ }).click()
  await page.getByRole('button', { name: 'Přidat platbu' }).click()
  const payment = page.getByRole('dialog')
  await payment.getByLabel('Název').fill('Oběd ve školce')
  await payment.getByLabel('Částka').fill('900')
  await payment.getByLabel('Kategorie').selectOption({ label: 'Jídlo' })
  await payment.getByRole('button', { name: 'Uložit platbu' }).click()
  await expect(payment).toBeHidden()
  await page.goto('/')
  await expect(
    page.getByText('Zatím 2 účty').filter({ visible: true }),
  ).toBeVisible()
  await expect(steps).toHaveCount(0)
  await page.getByRole('link', { name: 'Všechny (2)' }).click()
  await expect(page).toHaveURL('/ucty')
})
