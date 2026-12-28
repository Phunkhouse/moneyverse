import { expectAccessible } from './axe.ts'
import { expect, test } from '@playwright/test'
import { E2E_STATE_ARCHIVED } from './env.ts'

// MON-68 with an invented user: 50 000 Kč on a current account and 12 000 Kč on old savings, which
// also paid 500 Kč this month. The end puts everything back, so a retry starts from the same place.
test.use({ storageState: E2E_STATE_ARCHIVED })

test('an archived account leaves net worth until the switch includes it', async ({
  page,
}) => {
  const main = page.getByRole('main')
  const include = main.getByRole('switch', {
    name: 'Include archived accounts',
  })
  const saved = () =>
    page.waitForResponse((r) => r.request().method() === 'POST' && r.ok())
  const everywhere = async (worth: string, not?: string) => {
    for (const path of ['/', '/accounts', '/charts']) {
      await page.goto(path)
      await expect(main.getByText(worth, { exact: true }).first()).toBeVisible()
      if (not) await expect(main.getByText(not, { exact: true })).toHaveCount(0)
    }
    // Its spending counts either way.
    await expect(
      main.getByText('500 Kč', { exact: true }).first(),
    ).toBeVisible()
  }
  const archiveButton = async (name: string) => {
    await page.getByRole('button', { name: 'Edit account' }).click()
    const sheet = page.getByRole('dialog', { name: 'Edit account' })
    if (name === 'Archive')
      await expect(sheet.getByText(/balance is 12\s000\sKč/)).toBeVisible()
    await sheet.getByRole('button', { name, exact: true }).click()
    await expect(sheet).toBeHidden()
  }

  await everywhere('62 000 Kč')
  await expect(include).toHaveCount(0)

  await page.goto('/accounts')
  await main.getByRole('link', { name: /^Staré spoření/ }).click()
  await archiveButton('Archive')
  await expect(main.getByText(/isn’t counted in your net worth/)).toBeVisible()
  await everywhere('50 000 Kč', '62 000 Kč')

  await expect(include).not.toBeChecked()
  await expectAccessible(page)
  await Promise.all([saved(), include.click()])
  await expect(
    main.getByText('62 000 Kč', { exact: true }).first(),
  ).toBeVisible()
  await everywhere('62 000 Kč')
  await page.goto('/accounts')
  await expect(include).toBeChecked()
  // On its group's coloured card (MON-149).
  await expect(main.getByText('Including 1 archived account')).toBeVisible()
  await expectAccessible(page)

  await Promise.all([saved(), include.click()])
  await expect(include).not.toBeChecked()
  await expect(
    main.getByText('50 000 Kč', { exact: true }).first(),
  ).toBeVisible()
  await main.getByRole('group').getByText('Archived').click()
  await main.getByRole('link', { name: /^Staré spoření/ }).click()
  await archiveButton('Restore')
})
