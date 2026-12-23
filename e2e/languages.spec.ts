import { expect, test, type Page } from '@playwright/test'
import { E2E_STATE_ENGLISH, E2E_STATE_LANGUAGE, E2E_URL } from './env.ts'

// R-25, ADR 0016: one address in two languages, chosen in Nastavení for every device.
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
    await expect(html(page)).toHaveAttribute('lang', 'en-GB')
    await expect(
      page.getByRole('button', { name: 'Sign in with a passkey' }),
    ).toBeVisible()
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
    await expect(html(page)).toHaveAttribute('lang', 'en-GB')
    await expect(page).toHaveURL(`${E2E_URL}/ucty`)
    await expect(page.getByRole('main')).toContainText('20,100\u00a0Kč')
    const remembered = (await context.cookies()).find(
      ({ name }) => name === 'mv-lang',
    )
    expect(remembered?.value).toBe('en')

    // A move inside the app stays in English.
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Charts' })
      .click()
    await expect(page).toHaveURL(`${E2E_URL}/grafy`)
    await expect(html(page)).toHaveAttribute('lang', 'en-GB')

    // Commas between thousands go as soon as they can be told from a decimal comma.
    await page.goto('/ucty')
    await page.getByRole('button', { name: 'Add account' }).click()
    const sheet = page.getByRole('dialog', { name: 'New account' })
    await sheet.getByLabel('Name').fill('Rainy day')
    // British dates, and weeks that start on Monday.
    await expect(sheet.getByRole('textbox', { name: 'As of' })).toHaveValue(
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Prague' }).format(),
    )
    await sheet.getByRole('button', { name: 'Pick a date' }).click()
    const calendar = page.getByRole('dialog', { name: 'As of' })
    await expect(calendar.getByRole('columnheader').first()).toHaveText(/^M/)
    await page.keyboard.press('Escape')
    // While it is open, it keeps the focus and what is typed.
    await expect(calendar).toBeHidden()
    const opening = sheet.getByLabel('Opening balance')
    await opening.pressSequentially('1,50')
    await expect(opening).toHaveValue('1,50')
    await opening.fill('')
    await opening.pressSequentially('1,234,567.50')
    await expect(opening).toHaveValue('1234567.50')
    await opening.fill('2,345.50')
    await sheet.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('heading', { name: 'Rainy day' })).toBeVisible()
    await expect(page.getByRole('main')).toContainText('2,345.50\u00a0Kč')
  })

  test('the keypad and the page kept for no connection are English too', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(html(page)).toHaveAttribute('lang', 'en-GB')
    await page
      .getByRole('navigation')
      .getByRole('button', { name: 'Add transaction' })
      .click()
    const sheet = page.getByRole('dialog', { name: 'New transaction' })
    await sheet.getByRole('button', { name: '1', exact: true }).click()
    const mark = sheet.getByRole('button', { name: 'Decimal point' })
    await expect(mark).toHaveText('.')
    await mark.click()
    await sheet.getByRole('button', { name: '5', exact: true }).click()
    await expect(sheet.getByText('1.5', { exact: true })).toBeVisible()

    // The first page came in Czech and may have stored its own: the English one replaces it.
    const keptIn = () =>
      page.evaluate(async () => {
        const kept = await caches.match('/offline', { ignoreVary: true })
        return /<html lang="([\w-]+)"/.exec((await kept?.text()) ?? '')?.[1]
      })
    await expect.poll(keptIn).toBe('en-GB')
  })
})

test.describe('choosing a language', () => {
  test.use({ storageState: E2E_STATE_LANGUAGE })

  test('changes every screen at once and on other devices, and back', async ({
    page,
    browser,
  }) => {
    await page.goto('/nastaveni')
    const choice = page.getByRole('radiogroup', { name: 'Jazyk' })
    await expect(choice.getByRole('radio', { name: 'Čeština' })).toBeChecked()
    await choice.getByRole('radio', { name: 'English' }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Settings' }),
    ).toBeVisible()
    await expect(html(page)).toHaveAttribute('lang', 'en-GB')
    await expect(page).toHaveURL(`${E2E_URL}/nastaveni`)

    // A move inside the app, then another device that remembers nothing.
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Accounts' })
      .click()
    await expect(page.getByText('No accounts yet')).toBeVisible()
    const other = await browser.newContext({
      storageState: E2E_STATE_LANGUAGE,
      locale: 'cs-CZ',
    })
    const there = await other.newPage()
    await there.goto(`${E2E_URL}/plan`)
    await expect(
      there.getByRole('heading', { level: 1, name: 'Plan', exact: true }),
    ).toBeVisible()
    await other.close()

    await page.goto('/nastaveni')
    await page
      .getByRole('radiogroup', { name: 'Language' })
      .getByRole('radio', { name: 'Čeština' })
      .click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Nastavení' }),
    ).toBeVisible()
  })
})

test.describe('in English', () => {
  test.use({ storageState: E2E_STATE_ENGLISH })

  test('no screen has Czech left on it', async ({ page, context }) => {
    await context.addCookies([{ name: 'mv-lang', value: 'en', url: E2E_URL }])
    for (const path of [
      ...['/', '/ucty', '/transakce', '/plan', '/plan?zobrazeni=kalendar'],
      ...['/grafy', '/kategorie', '/nastaveni', '/data', '/ucty/none', '/none'],
    ]) {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      // What is shown, what only screen readers get, and the tab's title.
      const words = await page.evaluate(() =>
        [
          document.title,
          document.body.innerText,
          ...[...document.querySelectorAll('[aria-label],[placeholder]')].map(
            (e) =>
              `${e.getAttribute('aria-label')} ${e.getAttribute('placeholder')}`,
          ),
        ].join('\n'),
      )
      const czech = words
        .split('\n')
        .filter((line) =>
          /[ěščřžýáíéóúůďťň]/i.test(line.replace(/Kč|ČNB|Čeština/g, '')),
        )
      expect(czech, path).toEqual([])
    }
  })

  test('a browser that does not keep the language loads a page again only once', async ({
    page,
    context,
  }) => {
    let asked = 0
    await page.route('**/*', async (route) => {
      if (!route.request().headers()['next-action']) return route.fallback()
      asked++
      const response = await route.fetch()
      const headers = response.headers()
      delete headers['set-cookie']
      await context.clearCookies({ name: 'mv-lang' })
      await route.fulfill({ response, headers })
    })
    await page.goto('/')
    await expect.poll(() => asked).toBe(1)
    await page.waitForLoadState('networkidle')
    // It stays usable in the device's language, on the next page too.
    await page.goto('/ucty')
    await page.waitForLoadState('networkidle')
    await expect(html(page)).toHaveAttribute('lang', 'cs')
    expect(asked).toBe(1)
  })
})
