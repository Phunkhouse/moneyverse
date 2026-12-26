import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { chooseCategory } from './entry.ts'
import { E2E_STATE_OFFLINE } from './env.ts'

// R-5, ADR 0012: entries made without a connection wait on the device and are recorded once. Each
// test names its entries anew, so a retry or the other browser's run does not count them.
test.use({ storageState: E2E_STATE_OFFLINE })

const unique = (word: string) => `${word} ${crypto.randomUUID().slice(0, 8)}`

async function open(page: Page) {
  await page.goto('/transactions')
  await expect(
    page
      .getByRole('navigation')
      .getByRole('button', { name: 'Add transaction' }),
  ).not.toHaveAttribute('aria-disabled', 'true')
}

async function add(page: Page, what: string) {
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
    .click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  for (const digit of '129')
    await sheet.getByRole('button', { name: digit, exact: true }).click()
  await chooseCategory(sheet, 'Jídlo')
  await sheet.getByLabel('Description (optional)').fill(what)
  await sheet.getByRole('button', { name: /Save expense/ }).click()
  return sheet
}

const toast = (page: Page, words: string | RegExp) =>
  page.getByRole('status').filter({ hasText: words })
/** The entry in Transakce's list, as the server has it. */
const recorded = (page: Page, what: string) =>
  page
    .getByRole('table', { name: 'Transactions' })
    .getByRole('button', { name: what })
const recordedRow = (page: Page, what: string) =>
  page
    .getByRole('table', { name: 'Transactions' })
    .getByRole('row')
    .filter({ hasText: what })
const waitingList = (page: Page) =>
  page.getByRole('dialog', { name: 'Waiting to be sent' })

test('keeps an entry offline, lets it be changed, and sends it once when back online', async ({
  page,
  context,
}) => {
  await open(page)
  await context.setOffline(true)
  await expect(page.getByText(/You’re offline\. New entries/)).toBeVisible()

  const what = unique('Káva')
  const sheet = await add(page, what)
  await expect(toast(page, 'Saved on this phone')).toBeVisible()
  await expect(sheet).toBeHidden()
  await expect(
    page.getByText('You’re offline. Waiting to be sent: 1 entry.'),
  ).toBeVisible()
  await expect(recorded(page, what)).toHaveCount(0)

  await page.getByRole('button', { name: 'Show' }).click()
  await waitingList(page).getByRole('button', { name: what }).click()
  const edit = page.getByRole('dialog', { name: 'Edit transaction' })
  await expect(edit.getByLabel('Description (optional)')).toHaveValue(what)
  await edit.getByRole('button', { name: '5', exact: true }).click()
  await edit.getByRole('button', { name: /Save changes/ }).click()
  await expect(edit).toBeHidden()

  await context.setOffline(false)
  await expect(recorded(page, what)).toHaveCount(1)
  await expect(recordedRow(page, what)).toContainText(/1\s295/)
  await expect(page.getByText(/Waiting to be sent:/)).toHaveCount(0)
})

test('keeps waiting entries when the app is closed, and sends them when it opens', async ({
  page,
  context,
}) => {
  await open(page)
  await context.setOffline(true)
  const what = unique('Oběd')
  await add(page, what)
  await expect(toast(page, 'Saved on this phone')).toBeVisible()
  await page.close()

  await context.setOffline(false)
  const again = await context.newPage()
  await open(again)
  await expect(recorded(again, what)).toHaveCount(1)
})

test('records an entry once when the answer got lost, and keeps a change made meanwhile', async ({
  page,
}) => {
  await open(page)
  const what = unique('Lístek')
  let lost = 0
  // The server gets the entry; the device never hears back.
  await page.route('**/api/entries', async (route) => {
    lost += 1
    await route.fetch()
    await route.abort('connectionreset')
  })
  await add(page, what)
  await expect(toast(page, 'Saved on this phone')).toBeVisible()
  expect(lost).toBe(1)

  await page.getByRole('button', { name: 'Show' }).click()
  await waitingList(page).getByRole('button', { name: what }).click()
  const edit = page.getByRole('dialog', { name: 'Edit transaction' })
  await edit.getByRole('button', { name: '5', exact: true }).click()
  await page.unroute('**/api/entries')
  await edit.getByRole('button', { name: /Save changes/ }).click()

  await expect(recorded(page, what)).toHaveCount(1)
  await expect(recordedRow(page, what)).toContainText(/1\s295/)
})

test('stays open when the connection drops right after an entry was sent', async ({
  page,
}) => {
  await open(page)
  const what = unique('Jízdenka')
  // The entry gets through; loading the screen's new state does not.
  let cut = 0
  await page.route('**/transactions*', async (route) => {
    cut += 1
    await route.abort('connectionreset')
  })
  await add(page, what)
  await expect(toast(page, `129 Kč · ${what}`)).toBeVisible()
  await expect.poll(() => cut).toBeGreaterThan(0)
  await expect(
    page.getByRole('heading', { name: 'Transactions', level: 1 }),
  ).toBeVisible()
  await page.unroute('**/transactions*')
  await open(page)
  await expect(recorded(page, what)).toHaveCount(1)
})

test('takes an entry back with Undo, waiting or sent', async ({
  page,
  context,
}) => {
  await open(page)
  await context.setOffline(true)
  const waiting = unique('Zmrzlina')
  await add(page, waiting)
  await toast(page, 'Saved on this phone')
    .getByRole('button', { name: 'Undo' })
    .click()
  await expect(toast(page, 'Undone')).toBeVisible()
  await expect(page.getByText(/Waiting to be sent:/)).toHaveCount(0)
  await context.setOffline(false)

  const sent = unique('Kniha')
  await add(page, sent)
  await expect(recorded(page, sent)).toHaveCount(1)
  await toast(page, sent).getByRole('button', { name: 'Undo' }).click()
  await expect(recorded(page, sent)).toHaveCount(0)
  await expect(recorded(page, waiting)).toHaveCount(0)
})

test('keeps an entry the server refuses, with the reason, until it is deleted', async ({
  page,
  context,
}) => {
  await open(page)
  await context.setOffline(true)
  const what = unique('Taxi')
  await add(page, what)
  await expect(toast(page, 'Saved on this phone')).toBeVisible()
  // As if its account had been archived on another device: the real endpoint gets an unknown one.
  await page.route('**/api/entries', async (route) => {
    const message = route.request().postDataJSON()
    if (message.action === 'save')
      message.payload.accountId = crypto.randomUUID()
    await route.continue({ postData: JSON.stringify(message) })
  })
  await context.setOffline(false)

  await expect(page.getByText(/The server didn’t accept 1 entry/)).toBeVisible()
  await page.getByRole('button', { name: 'Show' }).click()
  await waitingList(page).getByRole('button', { name: what }).click()
  const edit = page.getByRole('dialog', { name: 'Edit transaction' })
  await expect(
    edit.getByText(/The server didn’t accept this entry/),
  ).toBeVisible()
  await edit.getByRole('button', { name: 'Delete transaction' }).click()
  await expect(page.getByText(/The server didn’t accept/)).toHaveCount(0)
  await expect(recorded(page, what)).toHaveCount(0)
})

test('says so when a saved transaction cannot be changed offline', async ({
  page,
  context,
}) => {
  await open(page)
  const what = unique('Chléb')
  await add(page, what)
  await expect(recorded(page, what)).toHaveCount(1)
  await context.setOffline(true)
  await recorded(page, what).click()
  const edit = page.getByRole('dialog', { name: 'Edit transaction' })
  await edit.getByRole('button', { name: /Save changes/ }).click()
  await expect(edit.getByText(/Check your connection/)).toBeVisible()
})

test('warns before signing out deletes waiting entries', async ({ page }) => {
  // The server is out of reach for entries only, so signing out itself works. The answer is made
  // up, so the other browser's run keeps its session.
  await page.route('**/api/entries', (route) => route.abort())
  await page.route('**/api/auth/sign-out', (route) =>
    route.fulfill({ json: { success: true } }),
  )
  await open(page)
  await add(page, unique('Dárek'))
  await expect(toast(page, 'Saved on this phone')).toBeVisible()

  await page.goto('/settings')
  await page.getByRole('button', { name: 'Sign out' }).click()
  const warning = page.getByRole('dialog', {
    name: 'Delete unsent entries?',
  })
  await expect(warning).toContainText('1 entry')
  await warning.getByRole('button', { name: 'Cancel' }).click()
  await expect(warning).toBeHidden()
  await expect(page.getByText(/Waiting to be sent: 1 entry/)).toBeVisible()

  await page.getByRole('button', { name: 'Sign out' }).click()
  await warning.getByRole('button', { name: 'Delete and sign out' }).click()
  await expect(page).toHaveURL(/\/sign-in/)
  await open(page)
  await expect(page.getByText(/Waiting to be sent:/)).toHaveCount(0)
})

test('signing out waits for the page, so the warning is never missed (MON-88)', async ({
  page,
}) => {
  await page.route('**/api/entries', (route) => route.abort())
  await open(page)
  await add(page, unique('Kniha'))
  await expect(toast(page, 'Saved on this phone')).toBeVisible()

  let load = () => {}
  const loading = new Promise<void>((resolve) => (load = resolve))
  await page.route('**/_next/static/**/*.js', async (route) => {
    await loading
    await route.continue()
  })
  await page.goto('/settings', { waitUntil: 'commit' })
  const signOut = page.getByRole('button', { name: 'Sign out' })
  await expect(signOut).toBeDisabled()
  load()
  await signOut.click()
  await expect(
    page.getByRole('dialog', { name: 'Delete unsent entries?' }),
  ).toContainText('1 entry')
})

test('the notice does not move the page under a press (MON-92)', async ({
  page,
}) => {
  await page.route('**/api/entries', (route) => route.abort())
  await open(page)
  await add(page, unique('Lampa'))
  await expect(toast(page, 'Saved on this phone')).toBeVisible()

  // The notice comes once sending has failed: here while the button is held.
  let fail = () => {}
  const sending = new Promise<void>((resolve) => (fail = resolve))
  await page.unroute('**/api/entries')
  await page.route('**/api/entries', async (route) => {
    await sending
    await route.abort()
  })
  const asked = page.waitForRequest('**/api/entries')
  await page.goto('/settings')
  await asked
  const signOut = page.getByRole('button', { name: 'Sign out' })
  await expect(signOut).toBeEnabled()
  await signOut.hover()
  await page.mouse.down()
  const failed = page.waitForEvent('requestfailed')
  fail()
  await failed
  await page.waitForTimeout(300)
  await page.mouse.up()
  const warning = page.getByRole('dialog', { name: 'Delete unsent entries?' })
  await expect(warning).toContainText('1 entry')
  await warning.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByText(/Waiting to be sent: 1 entry/)).toBeVisible()
})

test('asks before signing out when the device cannot be read (MON-88)', async ({
  page,
}) => {
  let signedOut = false
  await page.route('**/api/auth/sign-out', (route) => {
    signedOut = true
    return route.fulfill({ json: { success: true } })
  })
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Not readable', 'UnknownError')
    }
  })
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Sign out' }).click()
  const warning = page.getByRole('dialog', { name: 'Delete unsent entries?' })
  await expect(warning).toContainText('We can’t check')
  await warning.getByRole('button', { name: 'Cancel' }).click()
  await expect(warning).toBeHidden()
  expect(signedOut).toBe(false)

  await page.getByRole('button', { name: 'Sign out' }).click()
  await warning.getByRole('button', { name: 'Delete and sign out' }).click()
  await expect(page).toHaveURL(/\/sign-in/)
  expect(signedOut).toBe(true)
})

test('the notice and the waiting list have no accessibility problems', async ({
  page,
  context,
}) => {
  await open(page)
  await context.setOffline(true)
  await add(page, unique('Sešit'))
  await page.getByRole('button', { name: 'Show' }).click()
  await expect(waitingList(page)).toBeVisible()
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.playState !== 'running' ||
          !(a.timeline instanceof DocumentTimeline) ||
          a.effect?.getComputedTiming().endTime === Infinity,
      ),
  )
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations).toEqual([])
})
