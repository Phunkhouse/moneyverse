import { expect, test, type Page } from '@playwright/test'
import { createAuth } from '../src/server/auth/auth.ts'
import { createInvite } from '../src/server/auth/invites.ts'
import { createDb } from '../src/server/db/client.ts'
import { messages } from '../src/ui/messages/index.ts'
import {
  E2E_ENV,
  E2E_STATE_CZECH,
  E2E_STATE_ENGLISH,
  E2E_STATE_LANGUAGE,
  E2E_URL,
} from './env.ts'

// R-25, ADR 0016: one address in two languages. English for everyone who has not chosen Czech, so
// the other tests run in English; Czech is covered here and in a11y.spec.ts.
const html = (page: Page) => page.locator('html')
const signedOut = { cookies: [], origins: [] }

/** Every screen, with an account and an address that do not exist. */
const SCREENS = [
  ...['/', '/accounts', '/transactions', '/plan', '/plan?view=calendar'],
  '/plan?view=forecasts',
  ...[
    '/charts',
    '/categories',
    '/settings',
    '/settings/appearance',
    '/settings/language',
    '/settings/currency',
    '/settings/month',
    '/settings/devices',
    '/data',
    '/accounts/none',
    '/none',
  ],
]

/** What a screen shows, what only screen readers get, and the tab's title, line by line. */
async function wordsOn(page: Page, path: string) {
  await page.goto(path)
  await page.waitForLoadState('networkidle')
  const words = await page.evaluate(() =>
    [
      document.title,
      document.body.innerText,
      ...[...document.querySelectorAll('[aria-label],[placeholder]')].flatMap(
        (e) => [e.getAttribute('aria-label'), e.getAttribute('placeholder')],
      ),
    ].join('\n'),
  )
  return words.split('\n').map((line) => line.trim())
}

test.describe('signed out', () => {
  test.use({ storageState: signedOut })

  test('sign-in, invites and the offline page are in English', async ({
    page,
  }) => {
    for (const path of ['/sign-in', '/invite', '/offline']) {
      await page.goto(path)
      await expect(html(page)).toHaveAttribute('lang', 'en-GB')
    }
    const manifest = await page.request.get('/manifest.webmanifest')
    expect(await manifest.json()).toMatchObject({
      lang: 'en-GB',
      description: messages.en.app.description,
    })
  })

  test('what the device remembers wins, and the address stays the same', async ({
    page,
    context,
  }) => {
    await context.addCookies([{ name: 'mv-lang', value: 'cs', url: E2E_URL }])
    await page.goto('/sign-in')
    await expect(html(page)).toHaveAttribute('lang', 'cs')
    await expect(
      page.getByRole('button', { name: 'Přihlásit se přístupovým klíčem' }),
    ).toBeVisible()
    await expect(page).toHaveURL(`${E2E_URL}/sign-in`)
  })

  test.describe('on a device set to Czech', () => {
    test.use({ locale: 'cs-CZ' })

    test('an accepted invite keeps the language it was shown in, on every device', async ({
      page,
      context,
      browser,
    }) => {
      const auth = createAuth({
        db: createDb(E2E_ENV.DATABASE_URL),
        baseURL: E2E_URL,
        secret: E2E_ENV.BETTER_AUTH_SECRET,
      })
      const { internalAdapter } = await auth.$context
      const { token } = await createInvite(internalAdapter, {
        email: `e2e-${crypto.randomUUID()}@example.test`,
        name: 'Pozvaná uživatelka',
      })
      // The browser's own stand-in for a phone's passkeys.
      const browserTools = await context.newCDPSession(page)
      await browserTools.send('WebAuthn.enable')
      await browserTools.send('WebAuthn.addVirtualAuthenticator', {
        options: {
          protocol: 'ctap2',
          transport: 'internal',
          hasResidentKey: true,
          hasUserVerification: true,
          isUserVerified: true,
          automaticPresenceSimulation: true,
        },
      })

      await page.goto(`/invite#${token}`)
      await expect(html(page)).toHaveAttribute('lang', 'cs')
      await page
        .getByRole('button', { name: 'Vytvořit přístupový klíč' })
        .click()
      await expect(
        page.getByRole('heading', { level: 1, name: 'Přehled' }),
      ).toBeVisible()

      // An English device of the same person switches to Czech by itself.
      const other = await browser.newContext({
        storageState: await context.storageState(),
        locale: 'en-GB',
      })
      await other.clearCookies({ name: 'mv-lang' })
      const there = await other.newPage()
      await there.goto(`${E2E_URL}/settings/language`)
      await expect(
        there
          .getByRole('radiogroup', { name: 'Jazyk' })
          .getByRole('radio', { name: 'Čeština' }),
      ).toBeChecked()
      await other.close()
    })
  })
})

test('an address the app does not have is not found, a language in it included', async ({
  page,
}) => {
  for (const path of ['/neznama', '/neznama/stranka', '/cs/accounts', '/en']) {
    await page.goto(path)
    await expect(
      page.getByRole('heading', { name: 'Page not found' }),
    ).toBeVisible()
    await expect(page).toHaveTitle('Page not found · moneyverse')
  }
})

test.describe('with Czech chosen on another device', () => {
  test.use({ storageState: E2E_STATE_CZECH, serviceWorkers: 'allow' })

  test('a new device switches by itself, remembers it and takes Czech amounts', async ({
    page,
    context,
  }) => {
    await page.goto('/accounts')
    await expect(html(page)).toHaveAttribute('lang', 'cs')
    await expect(page).toHaveURL(`${E2E_URL}/accounts`)
    await expect(page.getByRole('main')).toContainText('20\u00a0100\u00a0Kč')
    const cookies = await context.cookies()
    expect(cookies.find((c) => c.name === 'mv-lang')?.value).toBe('cs')

    // Moving inside the app stays in Czech.
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Grafy' })
      .click()
    await expect(page).toHaveURL(`${E2E_URL}/charts`)
    await expect(html(page)).toHaveAttribute('lang', 'cs')

    await page.goto('/accounts')
    await page.getByRole('button', { name: 'Přidat účet' }).click()
    const sheet = page.getByRole('dialog', { name: 'Nový účet' })
    await sheet.getByLabel('Název').fill('Spoření')
    await expect(sheet.getByRole('textbox', { name: 'Ke dni' })).toHaveValue(
      /^\d{1,2}\.\s?\d{1,2}\.\s?\d{4}$/,
    )
    const opening = sheet.getByLabel('Počáteční zůstatek')
    await opening.fill('1,234')
    await opening.blur()
    await opening.fill('2 345,50')
    await sheet.getByRole('button', { name: 'Uložit' }).click()
    await expect(page.getByRole('heading', { name: 'Spoření' })).toBeVisible()
    await expect(page.getByRole('main')).toContainText('2\u00a0345,50\u00a0Kč')
  })

  test('the keypad and the page kept for no connection are Czech too', async ({
    page,
    context,
  }) => {
    await page.goto('/')
    await expect(html(page)).toHaveAttribute('lang', 'cs')
    await page
      .getByRole('navigation')
      .getByRole('button', { name: 'Přidat transakci' })
      .click()
    const sheet = page.getByRole('dialog', { name: 'Nová transakce' })
    await sheet.getByRole('button', { name: '1', exact: true }).click()
    const mark = sheet.getByRole('button', { name: 'Desetinná čárka' })
    await expect(mark).toHaveText(',')
    await mark.click()
    await sheet.getByRole('button', { name: '5', exact: true }).click()
    await expect(
      sheet.getByText('1,5\u00a0Kč', { exact: true }).first(),
    ).toBeVisible()
    await sheet.getByRole('button', { name: 'Hledat, např. Albert' }).click()
    await expect(
      sheet.getByRole('group', { name: 'Nedávné kategorie' }),
    ).toBeVisible()
    await sheet.getByRole('searchbox').fill('jidlo')
    await sheet.getByRole('searchbox').press('Enter')
    await expect(sheet.getByRole('searchbox')).toHaveCount(0)
    await sheet.getByRole('button', { name: /Uložit výdaj/ }).click()
    await expect(page.getByRole('status')).toContainText(
      'Uloženo 1,50\u00a0Kč · Jídlo',
    )

    // The first page came in English and may have stored its own: the Czech one replaces it once the
    // app is closed.
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready
      while (
        registration.installing ||
        !(registration.waiting ?? registration.active)!.scriptURL.endsWith('cs')
      )
        await new Promise((resolve) => setTimeout(resolve, 50))
    })
    const next = await context.newPage()
    await page.close()
    await next.waitForTimeout(500)
    await next.goto('/offline')
    const keptIn = () =>
      next.evaluate(async () => {
        const kept = await caches.match('/offline', { ignoreVary: true })
        return /<html lang="([\w-]+)"/.exec((await kept?.text()) ?? '')?.[1]
      })
    await expect.poll(keptIn).toBe('cs')
  })
})

test.describe('in Czech', () => {
  test.use({ storageState: E2E_STATE_CZECH })

  test('no screen has English left on it', async ({ page, context }) => {
    await context.addCookies([{ name: 'mv-lang', value: 'cs', url: E2E_URL }])
    const english = onlyEnglish()
    for (const path of SCREENS)
      expect(
        (await wordsOn(page, path)).filter((line) => english.has(line)),
        path,
      ).toEqual([])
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
    await page.goto('/accounts')
    await page.waitForLoadState('networkidle')
    await expect(html(page)).toHaveAttribute('lang', 'en-GB')
    expect(asked).toBe(1)
  })
})

/** The texts of the English list that the Czech one says differently. */
function onlyEnglish() {
  const found = new Set<string>()
  const walk = (en: object, cs: object) => {
    for (const [key, text] of Object.entries(en)) {
      const other = (cs as Record<string, unknown>)[key]
      if (typeof text === 'string' && text !== other) found.add(text)
      else if (text && typeof text === 'object') walk(text, other as object)
    }
  }
  walk(messages.en, messages.cs)
  // Texts Czech has too, elsewhere in its list.
  const czech = JSON.stringify(messages.cs)
  return new Set([...found].filter((text) => !czech.includes(`"${text}"`)))
}

test.describe('choosing a language', () => {
  test.use({ storageState: E2E_STATE_LANGUAGE })

  test('changes every screen at once and on other devices, and back', async ({
    page,
    browser,
  }) => {
    await page.goto('/settings/language')
    const choice = page.getByRole('radiogroup', { name: 'Language' })
    await expect(choice.getByRole('radio', { name: 'English' })).toBeChecked()
    await choice.getByRole('radio', { name: 'Čeština' }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Jazyk' }),
    ).toBeVisible()
    await expect(html(page)).toHaveAttribute('lang', 'cs')
    await expect(page).toHaveURL(`${E2E_URL}/settings/language`)

    // A move inside the app, then another device that remembers nothing.
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Účty' })
      .click()
    await expect(page.getByText('Zatím žádné účty')).toBeVisible()
    const other = await browser.newContext({
      storageState: E2E_STATE_LANGUAGE,
      locale: 'en-GB',
    })
    const there = await other.newPage()
    await there.goto(`${E2E_URL}/plan`)
    await expect(
      there.getByRole('heading', { level: 1, name: 'Plán', exact: true }),
    ).toBeVisible()
    await other.close()

    await page.goto('/settings/language')
    await page
      .getByRole('radiogroup', { name: 'Jazyk' })
      .getByRole('radio', { name: 'English' })
      .click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Language' }),
    ).toBeVisible()
  })
})

test.describe('without a choice', () => {
  test.use({ storageState: E2E_STATE_ENGLISH, locale: 'cs-CZ' })

  test('the app is English on a Czech device too: no Czech on any screen, no comma between thousands', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(html(page)).toHaveAttribute('lang', 'en-GB')
    for (const path of SCREENS)
      expect(
        (await wordsOn(page, path)).filter(
          (line) =>
            /[ěščřžýáíéóúůďťň]/i.test(line.replace(/Kč|ČNB|Čeština/g, '')) ||
            // Except the other number format's sample in Settings (MON-112).
            (/\d,\d{3}/.test(line) && line !== '121,060'),
        ),
        path,
      ).toEqual([])
  })

  test('commas between thousands go once they can be told from a decimal comma', async ({
    page,
  }) => {
    await page.goto('/accounts')
    await expect(html(page)).toHaveAttribute('lang', 'en-GB')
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
    // Left, the field shows its thousands as everywhere else.
    await opening.blur()
    await expect(opening).toHaveValue('1\u00a0234\u00a0567.5')
    await opening.fill('2,345.50')
    await sheet.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('heading', { name: 'Rainy day' })).toBeVisible()
    await expect(page.getByRole('main')).toContainText('2 345.50\u00a0Kč')

    await page.getByRole('button', { name: 'Edit account' }).click()
    await expect(
      page.getByRole('dialog').getByLabel('Opening balance'),
    ).toHaveValue('2\u00a0345.5')
  })
})
