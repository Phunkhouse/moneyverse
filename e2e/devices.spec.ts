import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import {
  E2E_INVITE_FILE,
  E2E_INVITE_UNVERIFIED_FILE,
  E2E_STATE_DEVICES,
  E2E_STATE_LOST,
} from './env.ts'

// What a lost device could still use is ended from another one (MON-136): its session and its passkey.
const part = (page: Page, title: string) =>
  page
    .getByRole('main')
    .locator('section')
    .filter({
      has: page.getByRole('heading', { name: title, exact: true }),
    })

test.describe('with a lost phone', () => {
  test.use({ storageState: E2E_STATE_DEVICES })

  test('signs out the phone, whose next page is the sign-in', async ({
    page,
    browser,
  }) => {
    const lost = await browser.newContext({ storageState: E2E_STATE_LOST })
    const phone = await lost.newPage()
    await phone.goto('/')
    await expect(phone.getByRole('heading', { level: 1 })).toBeVisible()

    await page.goto('/settings')
    await page.getByRole('link', { name: 'Devices and passkeys' }).click()
    const devices = part(page, 'Signed-in devices')
    await expect(devices.getByRole('listitem')).toHaveCount(3)
    await expect(devices.getByRole('listitem').first()).toContainText(
      'This device',
    )
    await expect(
      devices.getByRole('listitem').first().getByRole('button'),
    ).toHaveCount(0)
    await devices
      .getByRole('button', { name: 'Sign out: Safari · iPhone' })
      .click()
    await expect(
      page.getByText('Signed out: Safari · iPhone', { exact: true }),
    ).toBeVisible()
    await expect(devices.getByRole('listitem')).toHaveCount(2)
    // Not even a change of screen inside the app that is still open there.
    await phone.getByRole('link', { name: 'Accounts' }).first().click()
    await expect(phone).toHaveURL(/\/sign-in$/)
    await phone.goto('/')
    await expect(phone).toHaveURL(/\/sign-in$/)
    await lost.close()

    // Still signed in here.
    await page.goto('/settings/devices')
    await expect(devices.getByRole('listitem')).toHaveCount(2)
  })

  test('removes a passkey after asking, but never the last one', async ({
    page,
  }) => {
    await page.goto('/settings/devices')
    const passkeys = part(page, 'Passkeys')
    await expect(passkeys.getByRole('listitem')).toHaveCount(2)
    const old = passkeys.getByRole('button', {
      name: 'Remove: Passkey, Added 5 January 2026',
    })
    await old.click()
    const sheet = page.getByRole('dialog', { name: 'Remove this passkey?' })
    await sheet.getByRole('button', { name: 'Cancel' }).click()
    await expect(sheet).toBeHidden()
    await expect(passkeys.getByRole('listitem')).toHaveCount(2)
    await old.click()
    await sheet.getByRole('button', { name: 'Remove passkey' }).click()
    await expect(page.getByText('The passkey is removed.')).toBeVisible()
    await expect(sheet).toBeHidden()
    await expect(passkeys.getByRole('listitem')).toHaveCount(1)
    await expect(passkeys.getByRole('button')).toHaveCount(0)
    await expect(
      passkeys.getByText('You can’t remove your only passkey'),
    ).toBeVisible()
  })
})

/** The browser's own authenticators, which answer without a person. */
async function authenticators(page: Page) {
  const browser = await page.context().newCDPSession(page)
  await browser.send('WebAuthn.enable')
  return {
    /** One that can check who holds it, as with a fingerprint or a PIN, or one that cannot. */
    async add(verifies: boolean) {
      const { authenticatorId } = await browser.send(
        'WebAuthn.addVirtualAuthenticator',
        {
          options: {
            protocol: 'ctap2',
            transport: 'internal',
            hasResidentKey: true,
            hasUserVerification: verifies,
            isUserVerified: verifies,
            automaticPresenceSimulation: true,
          },
        },
      )
      return {
        remove: () =>
          browser.send('WebAuthn.removeVirtualAuthenticator', {
            authenticatorId,
          }),
        setVerified: (isUserVerified: boolean) =>
          browser.send('WebAuthn.setUserVerified', {
            authenticatorId,
            isUserVerified,
          }),
      }
    },
  }
}

async function signOut(page: Page) {
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/sign-in$/)
}

test.describe('with a real passkey', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('a removed passkey no longer signs in', async ({ page }) => {
    await (await authenticators(page)).add(true)
    const signIn = page.getByRole('button', { name: 'Sign in with a passkey' })

    await page.goto(`/invite#${await readFile(E2E_INVITE_FILE, 'utf8')}`)
    await page.getByRole('button', { name: 'Create passkey' }).click()
    await expect(page).toHaveURL('/')
    await signOut(page)
    await signIn.click()
    await expect(page).toHaveURL('/')

    await page.goto('/settings/devices')
    const passkeys = part(page, 'Passkeys')
    await expect(passkeys.getByRole('listitem')).toHaveCount(2)
    // The newest is first: the one just made.
    await passkeys
      .getByRole('button', { name: /^Remove/ })
      .first()
      .click()
    await page
      .getByRole('dialog', { name: 'Remove this passkey?' })
      .getByRole('button', { name: 'Remove passkey' })
      .click()
    await expect(page.getByText('The passkey is removed.')).toBeVisible()
    await signOut(page)
    await signIn.click()
    await expect(page.getByText('Signing in failed. Try again.')).toBeVisible()
    await expect(page).toHaveURL(/\/sign-in$/)
  })

  test('a passkey counts only when the device checked who holds it', async ({
    page,
  }) => {
    // The browser would refuse by itself. Told that no check is wanted, it answers without one, so
    // these are the server's refusals (MON-138).
    const asked: unknown[] = []
    let ask: string | null = 'discouraged'
    await page.route('**/api/auth/passkey/generate-*', async (route) => {
      const response = await route.fetch()
      const options = await response.json()
      const holder = options.authenticatorSelection ?? options
      asked.push(holder.userVerification)
      if (ask) holder.userVerification = ask
      await route.fulfill({ response, json: options })
    })
    const answer = (path: string) =>
      page.waitForResponse((r) => r.url().includes(`/passkey/${path}`))
    const { add } = await authenticators(page)
    const create = page.getByRole('button', { name: 'Create passkey' })
    const signIn = page.getByRole('button', { name: 'Sign in with a passkey' })

    const cannot = await add(false)
    await page.goto(
      `/invite#${await readFile(E2E_INVITE_UNVERIFIED_FILE, 'utf8')}`,
    )
    const registration = answer('verify-registration')
    await create.click()
    expect((await registration).status()).toBe(400)
    await expect(page).toHaveURL(/\/invite/)
    await cannot.remove()

    // The refusal did not use the invite up.
    ask = null
    const device = await add(true)
    await create.click()
    await expect(page).toHaveURL('/')
    await signOut(page)

    ask = 'discouraged'
    await device.setVerified(false)
    const refused = answer('verify-authentication')
    await signIn.click()
    expect((await refused).ok()).toBe(false)
    await expect(page.getByText('Signing in failed. Try again.')).toBeVisible()
    await expect(page).toHaveURL(/\/sign-in$/)

    ask = null
    await device.setVerified(true)
    await signIn.click()
    await expect(page).toHaveURL('/')
    // And the browser is told so: it makes the device ask.
    expect(new Set(asked)).toEqual(new Set(['required']))
  })
})
