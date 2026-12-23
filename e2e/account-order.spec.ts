import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { E2E_STATE_ORDER } from './env.ts'

// MON-72 with an invented user and eight accounts. Everything is checked against the order found at
// the start, because the phone and iPhone runs and a retry share the user.
test.use({ storageState: E2E_STATE_ORDER })

const NAMES = [
  ...['Alfa', 'Beta', 'Gama', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Théta'],
]

/** The accounts the page lists, first to last. */
async function listed(page: Page) {
  // Not Overview's tiles, which follow the order on Accounts.
  const links = page
    .getByRole('main')
    .getByRole('link', { name: new RegExp(`^(${NAMES.join('|')})`) })
    .and(page.locator(':not([aria-label="Everyday balance"] *)'))
  await expect(links.first()).toBeVisible()
  return (await links.allInnerTexts()).map((text) =>
    NAMES.find((n) => text.trim().startsWith(n))!,
  )
}

const sheetOf = (page: Page) =>
  page.getByRole('dialog', { name: 'Order of accounts' })
const namesIn = async (list: Locator) =>
  (await list.getByRole('listitem').allInnerTexts()).map((text) =>
    NAMES.find((n) => text.split('\n').includes(n))!,
  )

async function open(page: Page, path: string) {
  await page.goto(path)
  await page.getByRole('button', { name: 'Change order' }).click()
  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  return sheet
}

async function save(page: Page) {
  await sheetOf(page).getByRole('button', { name: 'Save' }).click()
  await expect(sheetOf(page)).toBeHidden()
}

async function accessible(page: Page) {
  // Contrast is measured on the settled sheet; endless animations never end (`a11y.spec.ts`).
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.timeline !== document.timeline ||
          a.effect?.getTiming().iterations === Infinity ||
          a.playState !== 'running',
      ),
  )
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])
}

test('accounts are ordered within their group with the keyboard, on every device', async ({
  page,
  browser,
}) => {
  await page.goto('/accounts')
  const before = await listed(page)
  const [first, second, third] = before

  const sheet = await open(page, '/accounts')
  const list = sheet.getByRole('list', { name: 'Everyday' })
  await accessible(page)
  // A group of one has nothing to order.
  await expect(sheet.getByRole('list', { name: 'Pension' })).toHaveCount(0)
  await expect(
    list.getByRole('button', { name: `Move ${first} up` }),
  ).toBeDisabled()

  const down = list.getByRole('button', { name: `Move ${first} down` })
  await down.focus()
  await page.keyboard.press('Enter')
  await expect(sheet.getByText(`${first}: 2 of 3`)).toBeAttached()
  await expect(down).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(sheet.getByText(`${first}: 3 of 3`)).toBeAttached()
  // At the end, the focus goes to the arrow that still works.
  await expect(
    list.getByRole('button', { name: `Move ${first} up` }),
  ).toBeFocused()
  expect(await namesIn(list)).toEqual([second, third, first])
  await save(page)

  const after = [second, third, first, ...before.slice(3)]
  await expect.poll(() => listed(page)).toEqual(after)
  const context = await browser.newContext({ storageState: E2E_STATE_ORDER })
  const other = await context.newPage()
  await other.goto('/accounts')
  expect(await listed(other)).toEqual(after)

  // Adding a transaction offers the accounts in the same order.
  await other.getByRole('button', { name: 'Add transaction' }).first().click()
  const choices = other.getByRole('dialog').getByRole('radiogroup', {
    name: 'Account',
  })
  await expect(choices.getByRole('radio').first()).toBeAttached()
  const offered = await choices.ariaSnapshot()
  expect(
    [...offered.matchAll(/radio "([^"]+)"/g)].map(
      ([, label]) => NAMES.find((n) => label.startsWith(n)) ?? label,
    ),
  ).toEqual(after.slice(0, 5))
  await context.close()
})

test('closing the sheet without saving changes nothing', async ({ page }) => {
  // Low enough for the sheet to scroll.
  await page.setViewportSize({ width: 375, height: 560 })
  await page.goto('/accounts')
  const before = await listed(page)
  const sheet = await open(page, '/accounts')
  await sheet.getByRole('button', { name: `Move ${before[0]} down` }).click()
  // Opened again, it starts from the saved order, at the top.
  const body = sheet.locator('.sf-dialog__body')
  await body.evaluate((e) => e.scrollTo(0, e.scrollHeight))
  expect(await body.evaluate((e) => e.scrollTop)).toBeGreaterThan(0)
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await page.getByRole('button', { name: 'Change order' }).click()
  await expect(
    sheet.getByRole('button', { name: `Move ${before[0]} up` }),
  ).toBeDisabled()
  await expect.poll(() => body.evaluate((e) => e.scrollTop)).toBe(0)
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('button', { name: 'Change order' })).toBeFocused()
  await page.reload()
  expect(await listed(page)).toEqual(before)
})

test('Overview has its own order, by dragging, until it is automatic again', async ({
  page,
}) => {
  await page.goto('/accounts')
  const onAccounts = await listed(page)

  let sheet = await open(page, '/')
  const automatic = sheet.getByRole('button', { name: 'Automatic' })
  if (await automatic.isVisible()) {
    await automatic.click()
    await expect(sheet).toBeHidden()
    sheet = await open(page, '/')
  }
  await expect(automatic).toHaveCount(0)
  const list = sheet.getByRole('list', { name: 'Accounts' })
  await expect(list.getByText('Not shown on Overview')).toBeVisible()
  await accessible(page)
  const before = await namesIn(list)
  expect(before).toHaveLength(8)

  // The last account, which Overview leaves out, goes to the top: the sheet scrolls on the way.
  const last = before[7]
  await drag(page, list, 7, 0)
  await expect.poll(() => namesIn(list)).toEqual([last, ...before.slice(0, 7)])
  await expect(sheet.getByText(`${last}: 1 of 8`)).toBeAttached()
  await save(page)
  await expect.poll(() => listed(page)).toEqual([last, ...before.slice(0, 5)])
  await page.reload()
  expect(await listed(page)).toEqual([last, ...before.slice(0, 5)])

  // Accounts keeps its own.
  await page.goto('/accounts')
  expect(await listed(page)).toEqual(onAccounts)

  sheet = await open(page, '/')
  await sheet.getByRole('button', { name: 'Automatic' }).click()
  await expect(sheet).toBeHidden()
  await expect.poll(() => listed(page)).toEqual(before.slice(0, 6))
})

test('a finger drags an account and does not scroll the sheet', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Only Chromium takes real touches here')
  const sheet = await open(page, '/accounts')
  const list = sheet.getByRole('list', { name: 'Everyday' })
  const before = await namesIn(list)
  // Waits until the sheet has stopped sliding in; positions before that are wrong.
  await list.getByRole('listitem').first().scrollIntoViewIfNeeded()
  const [from, to] = await Promise.all([middle(list, 0), middle(list, 1)])
  const touch = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: y === undefined ? [] : [{ x: from.x, y }],
    })
  await send('touchStart', from.y)
  for (let i = 1; i <= 8; i++)
    await send('touchMove', from.y + ((to.y - from.y + 8) * i) / 8)
  await send('touchEnd')
  await expect
    .poll(() => namesIn(list))
    .toEqual([before[1], before[0], before[2]])
})

/** The middle of a row's handle. */
async function middle(list: Locator, index: number) {
  const handle = list.getByRole('listitem').nth(index).locator('svg').first()
  const box = (await handle.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Drags with the mouse, holding at the sheet's edge while a row out of sight scrolls into it. */
async function drag(page: Page, list: Locator, from: number, to: number) {
  const items = list.getByRole('listitem')
  await items.nth(from).scrollIntoViewIfNeeded()
  const start = await middle(list, from)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  const body = (await sheetOf(page).boundingBox())!
  await page.mouse.move(start.x, start.y - 30, { steps: 3 })
  const target = await middle(list, to)
  await page.mouse.move(start.x, Math.max(target.y - 6, body.y + 80), {
    steps: 8,
  })
  await expect
    .poll(async () => (await middle(list, to)).y > body.y + 60)
    .toBe(true)
  // Once the scrolling is over, up to the list's own edge: a row that has already made room stands
  // lower than its place, so its position would be one too low.
  const edge = async () => (await list.boundingBox())!.y
  let top = await edge()
  await expect
    .poll(
      async () => {
        const previous = top
        top = await edge()
        return top === previous
      },
      { intervals: [100] },
    )
    .toBe(true)
  await page.mouse.move(start.x, top, { steps: 4 })
  await page.mouse.up()
}
