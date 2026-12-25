import { expect, test, type Page } from '@playwright/test'
import { E2E_STATE_PICTURES } from './env.ts'

// MON-89: a large amount has Geist's digits with small decimals and currency. The invented user is
// the one whose accounts no other test adds up.
test.use({
  storageState: E2E_STATE_PICTURES,
  viewport: { width: 320, height: 700 },
})

/** The figure read as this text, as it is drawn: its font, and whether it stays in its box. */
async function drawn(page: Page, text: RegExp) {
  const read = page.getByRole('main').getByText(text).first()
  await expect(read).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  return read.evaluate((el) => {
    const parts = el.nextElementSibling!
    let box = el.parentElement!.parentElement!
    while (getComputedStyle(box).display === 'inline') box = box.parentElement!
    const size = (e: Element) => parseFloat(getComputedStyle(e).fontSize)
    return {
      hidden: parts.getAttribute('aria-hidden'),
      same: parts.textContent === el.textContent,
      geist: getComputedStyle(parts).fontFamily.startsWith('geistDigits'),
      loaded: [...document.fonts].some(
        (f) => f.family.includes('geistDigits') && f.status === 'loaded',
      ),
      quiet: [...parts.children].every((part) => size(part) < size(parts)),
      fits:
        parts.getBoundingClientRect().right <=
          box.getBoundingClientRect().right &&
        document.documentElement.scrollWidth <= window.innerWidth,
    }
  })
}
const good = {
  hidden: 'true',
  same: true,
  geist: true,
  loaded: true,
  quiet: true,
  fits: true,
}

test('seven digits fit a 320 px phone and are read as one value', async ({
  page,
}) => {
  await page.goto('/accounts')
  await page.getByRole('button', { name: 'Add account' }).click()
  const sheet = page.getByRole('dialog', { name: 'New account' })
  await sheet
    .getByLabel('Name')
    .fill(`Velký účet ${crypto.randomUUID().slice(0, 8)}`)
  await sheet.getByLabel('Opening balance').fill('1234567.89')
  await sheet.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]{36}$/)

  expect(await drawn(page, /^1\s234\s567\.89\sKč$/)).toEqual(good)
  for (const path of ['/accounts', '/', '/charts']) {
    await page.goto(path)
    expect(await drawn(page, /^\d\s\d{3}\s\d{3}\sKč$/), path).toEqual(good)
  }
})

test('the longest amount in quick add fits a 320 px phone', async ({
  page,
}) => {
  await page.goto('/')
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
    .click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  await expect(sheet).toBeVisible()
  await page.keyboard.type('987654321.98')
  const read = sheet.getByText(/^987\s654\s321\.98\sKč$/).first()
  await expect(read).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const sides = await read.evaluate((el) => {
    const figure = el.nextElementSibling!.getBoundingClientRect()
    const place = el.closest('p')!.getBoundingClientRect()
    return [figure.left - place.left, place.right - figure.right]
  })
  for (const side of sides) expect(side).toBeGreaterThanOrEqual(0)
})
