import { expectAccessible } from './axe.ts'
import { expect, type BrowserContext, type Page } from '@playwright/test'
import { openCategorySearch, chooseCategory, searchClosed } from './entry.ts'
import { E2E_STATE_OFFLINE } from './env.ts'
import { test } from './on-disk.ts'

// R-5, ADR 0012: the app opens without a connection, with quick add and the waiting entries.
test.use({ storageState: E2E_STATE_OFFLINE, serviceWorkers: 'allow' })

const unique = (word: string) => `${word} ${crypto.randomUUID().slice(0, 8)}`
const heading = (page: Page) =>
  page.getByRole('heading', { name: 'No connection', level: 1 })

/** Opens the app once with a connection, until it is ready to open without one. */
async function visit(page: Page) {
  await page.goto('/transactions')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', resolve, {
          once: true,
        }),
      )
  })
}

/** A new window without a connection, as when the app is opened from the home screen. */
async function openOffline(page: Page, context: BrowserContext, path = '/') {
  await page.close()
  await context.setOffline(true)
  const opened = await context.newPage()
  await opened.goto(path)
  await expect(heading(opened)).toBeVisible()
  return opened
}

async function add(page: Page, what: string) {
  await page.getByRole('button', { name: 'Add transaction' }).click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  for (const digit of '129')
    await sheet.getByRole('button', { name: digit, exact: true }).click()
  await openCategorySearch(sheet)
  await expect(
    sheet.getByRole('group', { name: 'Recent categories' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Back to the transaction' }).click()
  await searchClosed(sheet)
  await chooseCategory(sheet, 'Jídlo')
  await sheet.getByLabel('Description (optional)').fill(what)
  await sheet.getByRole('button', { name: /Save expense/ }).click()
  await expect(sheet).toBeHidden()
}

test('opens without a connection, takes an entry and sends it when back online', async ({
  page,
  context,
}) => {
  await visit(page)
  const offline = await openOffline(page, context)
  const what = unique('Trajekt')
  await add(offline, what)
  await expect(offline.getByRole('button', { name: what })).toBeVisible()

  // Closed and opened again, still without a connection.
  const again = await openOffline(offline, context, '/transactions')
  await expect(again.getByRole('button', { name: what })).toBeVisible()

  // Back online it returns to the app by itself, which sends the entry.
  await context.setOffline(false)
  await expect(
    again.getByRole('navigation').getByRole('button', {
      name: 'Add transaction',
    }),
  ).toBeVisible({ timeout: 20_000 })
  await again.goto('/transactions')
  await expect(
    again
      .getByRole('table', { name: 'Transactions' })
      .getByRole('button', { name: what }),
  ).toHaveCount(1)
})

test('hides numbers without a connection too, although the page was stored before (MON-145)', async ({
  page,
  context,
}) => {
  await visit(page)
  await context.addCookies([
    { name: 'mv-hide', value: '1', url: new URL(page.url()).origin },
  ])
  const offline = await openOffline(page, context)
  const what = unique('Skryté')
  await add(offline, what)
  const entry = offline.getByRole('button', { name: what })
  await expect(entry).toContainText('•••')
  await expect(entry).not.toContainText('129')

  await context.clearCookies({ name: 'mv-hide' })
  const again = await openOffline(offline, context)
  await expect(again.getByRole('button', { name: what })).toContainText('129')
})

test('takes an entry with data an older version stored, without icons and descriptions (MON-100, MON-113)', async ({
  page,
  context,
}) => {
  await visit(page)
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('moneyverse')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('form', 'readwrite')
      const store = tx.objectStore('form')
      const request = store.get('form')
      request.onsuccess = () => {
        const form = request.result
        for (const account of form.accounts) {
          delete account.icon
          delete account.color
          delete account.picture
        }
        delete form.descriptions
        store.put(form, 'form')
      }
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
    db.close()
  })
  const offline = await openOffline(page, context)
  await offline.getByRole('button', { name: 'Add transaction' }).click()
  const account = offline.locator('.sf-choice').filter({ hasText: 'Karta' })
  await expect(account).toBeVisible()
  await expect(account.locator('svg')).toHaveCount(0)
  await offline.getByRole('button', { name: 'Close' }).click()
  const what = unique('Přívoz')
  await add(offline, what)
  await expect(offline.getByRole('button', { name: what })).toBeVisible()
})

test('an old Czech address opens with and without a connection', async ({
  page,
  context,
}) => {
  await visit(page)
  await page.goto('/ucty')
  await expect(page).toHaveURL('/accounts')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Accounts')
  // Another one, so the browser has no remembered redirect for it.
  await openOffline(page, context, '/transakce')
})

test('a newer build waits until the app is closed, and then replaces the stored files', async ({
  page,
  context,
}) => {
  await visit(page)
  const inUse = () =>
    page.evaluate(() => navigator.serviceWorker.controller!.scriptURL)
  const before = await inUse()
  await page.evaluate(async () => {
    const { ready } = navigator.serviceWorker
    await navigator.serviceWorker.register('/sw.js?v=next-build')
    while (!(await ready).waiting)
      await new Promise((resolve) => setTimeout(resolve, 50))
  })
  // The pages here still belong to this build and would register it again, in place of the new one.
  await context.addInitScript(() => {
    ServiceWorkerContainer.prototype.register = () =>
      navigator.serviceWorker.ready
  })
  // Pages go on loading through the one in use (MON-77).
  await page.goto('/accounts')
  await page.goto('/transactions')
  expect(await inUse()).toBe(before)

  // Closing the app lets the new one take over. A blank window keeps the browser open.
  const watcher = await context.newPage()
  await page.close()
  await watcher.waitForTimeout(500)
  await watcher.goto('/offline')
  await expect
    .poll(() => watcher.evaluate(() => caches.keys()))
    .toEqual(['moneyverse-offline-next-build'])
  await openOffline(watcher, context)
})

test('shows the offline page when the connection hangs', async ({
  page,
  context,
  browserName,
}) => {
  // Only Chromium lets a test hold back a service worker's own request.
  test.skip(browserName === 'webkit', 'cannot hold back the request')
  await visit(page)
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await context.route('**/accounts', async (route) => {
    await held
    await route.abort()
  })
  await page.goto('/accounts')
  await expect(page).toHaveURL(/\/offline$/)
  await expect(heading(page)).toBeVisible()
  release()
})

test('shows the moving logo while the server is slow, then the page', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'cannot hold back the request')
  await visit(page)
  await page.close()
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  let asked = 0
  await context.route('**/accounts', async (route) => {
    asked++
    await held
    await route.continue()
  })
  const opened = await context.newPage()
  await opened.goto('/accounts')
  const logo = opened.getByRole('img', { name: 'moneyverse', exact: true })
  await expect(logo).toBeVisible()
  await expect(opened).toHaveTitle('moneyverse')
  // Its own strict policy lets it move and ask for the page; it goes on moving while it waits.
  const time = () =>
    opened.evaluate(() => Number(document.getAnimations()[0].currentTime))
  const before = await time()
  await opened.waitForTimeout(500)
  expect(await time()).toBeGreaterThan(before)

  release()
  await expect(opened.getByRole('heading', { level: 1 })).toHaveText('Accounts')
  await expect(opened).toHaveURL('/accounts')
  expect(asked).toBe(1)
  // Back does not lead to the logo.
  expect(await opened.evaluate(() => history.length)).toBeLessThanOrEqual(2)
})

test('the moving logo has no accessibility problems and stands still on request', async ({
  page,
}) => {
  const moving = () => page.evaluate(() => document.getAnimations().length)
  await page.goto('/opening.html')
  await expect(page.getByRole('img', { name: 'moneyverse' })).toBeVisible()
  expect(await moving()).toBe(2)
  await expectAccessible(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await moving()).toBe(0)
})

test('the moving logo stays where the launch image has it when iOS corrects the height', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { get: () => true })
    Object.defineProperty(screen, 'height', { get: () => 874 })
  })
  const middle = async () => {
    const box = await page
      .getByRole('img', { name: 'moneyverse' })
      .boundingBox()
    return box && box.y + box.height / 2
  }
  // An app opened from the home screen first gets the whole screen's height, then the height below
  // the 62 px status bar (measured on iOS 27).
  await page.setViewportSize({ width: 402, height: 874 })
  await page.goto('/opening.html')
  expect(await middle()).toBe(437)
  await page.setViewportSize({ width: 402, height: 812 })
  await expect.poll(middle).toBe(437 - 62)
})

test('keeps no page or answer with financial data on the device', async ({
  page,
}) => {
  await visit(page)
  await page.goto('/')
  await page.goto('/accounts')
  const stored = await page.evaluate(async () => {
    const urls: string[] = []
    for (const name of await caches.keys())
      for (const request of await (await caches.open(name)).keys())
        urls.push(new URL(request.url).pathname)
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('moneyverse')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const form = await new Promise<Record<string, unknown>>((resolve) => {
      const request = db.transaction('form').objectStore('form').get('form')
      request.onsuccess = () => resolve(request.result)
    })
    db.close()
    const accounts = form.accounts as Record<string, unknown>[]
    return {
      urls,
      form: Object.keys(form).sort(),
      account: Object.keys(accounts[0]).sort(),
    }
  })
  expect(stored.urls).toContain('/offline')
  expect(stored.urls.some((url) => url.endsWith('.woff2'))).toBe(true)
  expect(
    stored.urls.filter(
      (url) =>
        !['/offline', '/opening.html'].includes(url) &&
        !url.startsWith('/_next/static/'),
    ),
  ).toEqual([])
  expect(stored.form).toEqual([
    'accounts',
    'categories',
    'descriptions',
    'lastAccountId',
    'today',
    'userId',
  ])
  expect(stored.account).toEqual([
    'color',
    'currency',
    'icon',
    'id',
    'name',
    'picture',
    'valueTracked',
  ])
})

test('after signing out, offers nothing of the last user', async ({
  page,
  context,
  browserName,
}) => {
  // In WebKit a page with a service worker sends the real request, which would end the session.
  test.skip(browserName === 'webkit', 'the sign-out answer cannot be made up')
  await context.route('**/api/auth/sign-out', (route) =>
    route.fulfill({ json: { success: true } }),
  )
  await visit(page)
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/sign-in/)

  const offline = await openOffline(page, context)
  await expect(offline.getByText(/Connect to the internet/)).toBeVisible()
  await expect(
    offline.getByRole('button', { name: 'Add transaction' }),
  ).toHaveCount(0)
})

test('the offline page has no accessibility problems', async ({
  page,
  context,
}) => {
  await visit(page)
  const offline = await openOffline(page, context)
  await add(offline, unique('Mapa'))
  await offline.getByRole('button', { name: 'Close' }).click()
  await expect(offline.getByRole('status')).toHaveCount(0)
  await expectAccessible(offline, { bestPractices: true })
})
