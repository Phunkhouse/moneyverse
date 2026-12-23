import { expect, test, type Page } from '@playwright/test'
import { E2E_STATE_ENGLISH, E2E_URL } from './env.ts'

// R-25, ADR 0016: one address in two languages. The English texts come with MON-62, so these look
// at what already differs: the document's language, amounts and what can be typed.
const html = (page: Page) => page.locator('html')
const signedOut = { cookies: [], origins: [] }

test.describe('signed out', () => {
  test.use({ storageState: signedOut })

  test('the device decides, and the address stays the same', async ({
    page,
    context,
  }) => {
    await page.goto('/prihlaseni')
    await expect(html(page)).toHaveAttribute('lang', 'cs')
    await context.addCookies([{ name: 'mv-lang', value: 'en', url: E2E_URL }])
    await page.goto('/prihlaseni')
    await expect(html(page)).toHaveAttribute('lang', 'en')
    await expect(page).toHaveURL(`${E2E_URL}/prihlaseni`)
  })
})

test('an address the app does not have is not found, a language in it included', async ({
  page,
}) => {
  for (const path of ['/neznama', '/neznama/stranka', '/cs/ucty', '/en']) {
    await page.goto(path)
    await expect(
      page.getByRole('heading', { name: 'Stránka neexistuje' }),
    ).toBeVisible()
    await expect(page).toHaveTitle('Stránka neexistuje · moneyverse')
  }
})

test.describe('with English chosen on another device', () => {
  test.use({ storageState: E2E_STATE_ENGLISH, serviceWorkers: 'allow' })

  test('a new device switches by itself, remembers it and takes English amounts', async ({
    page,
    context,
  }) => {
    await page.goto('/ucty')
    await expect(html(page)).toHaveAttribute('lang', 'en')
    await expect(page).toHaveURL(`${E2E_URL}/ucty`)
    await expect(page.getByRole('main')).toContainText('1,234.50\u00a0Kč')
    const remembered = (await context.cookies()).find(
      ({ name }) => name === 'mv-lang',
    )
    expect(remembered?.value).toBe('en')

    // A move inside the app stays in English.
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Grafy' })
      .click()
    await expect(page).toHaveURL(`${E2E_URL}/grafy`)
    await expect(html(page)).toHaveAttribute('lang', 'en')

    // Commas between thousands go as soon as they can be told from a decimal comma.
    await page.goto('/ucty')
    await page.getByRole('button', { name: 'Přidat účet' }).click()
    const sheet = page.getByRole('dialog', { name: 'Nový účet' })
    await sheet.getByLabel('Název').fill('Rainy day')
    const opening = sheet.getByLabel('Počáteční zůstatek')
    await opening.pressSequentially('1,50')
    await expect(opening).toHaveValue('1,50')
    await opening.fill('')
    await opening.pressSequentially('1,234,567.50')
    await expect(opening).toHaveValue('1234567.50')
    await opening.fill('2,345.50')
    await sheet.getByRole('button', { name: 'Uložit' }).click()
    await expect(page.getByRole('heading', { name: 'Rainy day' })).toBeVisible()
    await expect(page.getByRole('main')).toContainText('2,345.50\u00a0Kč')
  })

  test('the keypad and the page kept for no connection are English too', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(html(page)).toHaveAttribute('lang', 'en')
    await page
      .getByRole('navigation')
      .getByRole('button', { name: 'Přidat transakci' })
      .click()
    const sheet = page.getByRole('dialog', { name: 'Nová transakce' })
    await sheet.getByRole('button', { name: '1', exact: true }).click()
    const mark = sheet.getByRole('button', { name: 'Desetinná čárka' })
    await expect(mark).toHaveText('.')
    await mark.click()
    await sheet.getByRole('button', { name: '5', exact: true }).click()
    await expect(sheet.getByText('1.5', { exact: true })).toBeVisible()

    // The first page came in Czech and may have stored its own: the English one replaces it.
    const keptIn = () =>
      page.evaluate(async () => {
        const kept = await caches.match('/offline', { ignoreVary: true })
        return /<html lang="(\w+)"/.exec((await kept?.text()) ?? '')?.[1]
      })
    await expect.poll(keptIn).toBe('en')
  })
})
