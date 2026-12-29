import { expect, test, type Page } from '@playwright/test'
import { settled } from './axe.ts'
import { openCategorySearch } from './entry.ts'

// MON-11, ADR 0022: a page runs only scripts with its own nonce, and no screen needs more.

declare global {
  interface Window {
    refused: string[]
  }
}

/** Collects what the policy refuses, from the first script on. */
const watch = (page: Page) =>
  page.addInitScript(() => {
    window.refused = []
    document.addEventListener('securitypolicyviolation', (e) =>
      window.refused.push(
        `${location.pathname}: ${e.effectiveDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}`,
      ),
    )
  })

const refused = (page: Page) => page.evaluate(() => window.refused)

const policyOf = (headers: Record<string, string>) =>
  headers['content-security-policy'] ?? ''

test('no screen needs anything the policy refuses', async ({ page }) => {
  await watch(page)
  await page.goto('/accounts')
  const account = await page
    .locator('main a[href^="/accounts/"]')
    .first()
    .getAttribute('href')
  for (const path of [
    '/',
    '/transactions',
    '/accounts',
    account!,
    '/plan',
    '/plan?view=calendar',
    '/plan?view=forecasts',
    '/charts',
    '/settings',
    '/settings/appearance',
    '/settings/currency',
    '/settings/language',
    '/settings/month',
    '/settings/devices',
    '/categories',
    '/data',
    '/sign-in',
    '/invite',
    '/offline',
    '/nothing-here',
  ]) {
    const response = await page.goto(path)
    expect(policyOf(response!.headers()), path).toContain("'strict-dynamic'")
    await expect(page.locator('h1:visible').first(), path).toBeVisible()
    await settled(page)
    expect(await refused(page)).toEqual([])
  }
})

test('nor do taps between pages and a new transaction', async ({ page }) => {
  await watch(page)
  await page.goto('/')
  const menu = page.getByRole('navigation')
  for (const name of ['Transactions', 'Accounts', 'Plan', 'Charts']) {
    await menu.getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
  }
  await menu.getByRole('button', { name: 'Add transaction' }).click()
  await openCategorySearch(
    page.getByRole('dialog', { name: 'New transaction' }),
  )
  expect(await refused(page)).toEqual([])
})

test('a script slipped into a page does not run', async ({ page }) => {
  await watch(page)
  await page.goto('/sign-in')
  await page.evaluate(() => {
    const holder = document.createElement('div')
    holder.innerHTML =
      '<img src="/nothing.png" onerror="document.title = `ran`">'
    document.body.append(holder)
  })
  await expect
    .poll(async () => (await refused(page)).join())
    .toContain('script-src-attr inline')
  expect(await page.title()).not.toBe('ran')
})

test('every answer has one policy, and each page a new nonce', async ({
  page,
}) => {
  const policy = async (path: string) =>
    (await page.request.get(path))
      .headersArray()
      .flatMap(({ name, value }) =>
        name.toLowerCase() === 'content-security-policy' ? [value] : [],
      )
  const [first, second] = [await policy('/sign-in'), await policy('/sign-in')]
  expect(first).toHaveLength(1)
  expect(second).toHaveLength(1)
  expect(first).not.toEqual(second)
  for (const path of [
    '/sw.js',
    '/opening.html',
    '/icon.svg',
    '/manifest.webmanifest',
    '/icons/icon-192.png',
    '/api/entries',
    '/api/export',
    '/api/auth/get-session',
  ]) {
    const [only, ...more] = await policy(path)
    expect(only, path).toContain("frame-ancestors 'none'")
    expect(more, path).toEqual([])
  }
})
