import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { E2E_INVITE_FILE, E2E_STATE_DEVICES, E2E_STATE_LOST } from './env.ts'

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

test.describe('with a real passkey', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('a removed passkey no longer signs in', async ({ page }) => {
    // The browser's own authenticator, which answers without a person.
    const browser = await page.context().newCDPSession(page)
    await browser.send('WebAuthn.enable')
    await browser.send('WebAuthn.addVirtualAuthenticator', {
      options: {
        protocol: 'ctap2',
        transport: 'internal',
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    })
    const signOut = async () => {
      await page.goto('/settings')
      await page.getByRole('button', { name: 'Sign out', exact: true }).click()
      await expect(page).toHaveURL(/\/sign-in$/)
    }
    const signIn = page.getByRole('button', { name: 'Sign in with a passkey' })

    await page.goto(`/invite#${await readFile(E2E_INVITE_FILE, 'utf8')}`)
    await page.getByRole('button', { name: 'Create passkey' }).click()
    await expect(page).toHaveURL('/')
    await signOut()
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
    await signOut()
    await signIn.click()
    await expect(page.getByText('Signing in failed. Try again.')).toBeVisible()
    await expect(page).toHaveURL(/\/sign-in$/)
  })
})
