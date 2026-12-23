import { expect, test, type Page } from '@playwright/test'
import { E2E_STATE_ENGLISH } from './env.ts'

// MON-75: a phone lays its keyboard over the page, so a sheet has to make room for it. Subfloor's
// dialog does; these keep our sheets' own parts, such as sticky buttons, clear of it. Test browsers
// have no keyboard: the visible part of the page is made smaller by hand, as iOS and Android do.
test.use({ storageState: E2E_STATE_ENGLISH })

const KEYBOARD = 320

async function setKeyboard(page: Page, height: number) {
  await page.evaluate((covered) => {
    Object.defineProperty(window.visualViewport, 'height', {
      configurable: true,
      get: () => window.innerHeight - covered,
    })
    window.visualViewport?.dispatchEvent(new Event('resize'))
  }, height)
}

const SHEETS = [
  { path: '/', open: 'Add transaction', title: 'New transaction' },
  { path: '/accounts', open: 'Add account', title: 'New account' },
  { path: '/accounts', open: 'Enter', title: 'Investment values' },
  { path: '/categories', open: 'Add category', title: 'New category' },
  { path: '/plan', open: 'Edit budgets', title: 'Monthly budgets' },
  {
    path: '/plan?view=calendar',
    open: 'Add payment',
    title: 'New recurring payment',
  },
]

for (const { path, open, title } of SHEETS)
  test(`the keyboard covers no field of “${title}”`, async ({ page }) => {
    await page.goto(path)
    await page
      .getByRole('button', { name: open, exact: true })
      .filter({ visible: true })
      .first()
      .click()
    const sheet = page.getByRole('dialog', { name: title })
    await expect(sheet).toBeVisible()
    // Its slide in has ended.
    await sheet.evaluate((element) =>
      Promise.all(element.getAnimations().map((a) => a.finished)),
    )
    const before = await sheet.boundingBox()
    const visible = page.viewportSize()!.height - KEYBOARD

    // A date field opens its calendar instead (`inputmode="none"`), so nothing covers it.
    const fields = sheet
      .getByRole('textbox')
      .and(sheet.locator(':not([inputmode="none"])'))
      .filter({ visible: true })
    const count = await fields.count()
    expect(count).toBeGreaterThan(0)
    for (let i = 0; i < count; i++) {
      const field = fields.nth(i)
      // Focus alone, as a finger on it: Playwright's own click would scroll to it.
      await field.evaluate((e: HTMLElement) => e.focus({ preventScroll: true }))
      await setKeyboard(page, KEYBOARD)
      await expect(async () => {
        const box = (await field.boundingBox())!
        expect(box.y + box.height).toBeLessThanOrEqual(visible)
        // Neither the sheet's header nor its buttons lie over it.
        expect(
          await field.evaluate((e) => {
            const { x, y, width, height } = e.getBoundingClientRect()
            return [y + 2, y + height - 2].every((at) =>
              e.contains(document.elementFromPoint(x + width / 2, at)),
            )
          }),
        ).toBe(true)
      }).toPass({ timeout: 3000 })
      await setKeyboard(page, 0)
    }

    // With the keyboard open, the rest can be scrolled to, down to the last button.
    await setKeyboard(page, KEYBOARD)
    const last = sheet.getByRole('button').last()
    // The sheet moves with the keyboard, so it takes a moment.
    await expect(async () => {
      await last.scrollIntoViewIfNeeded()
      const box = (await last.boundingBox())!
      expect(box.y + box.height).toBeLessThanOrEqual(visible)
      expect((await sheet.boundingBox())!.y).toBeGreaterThanOrEqual(0)
    }).toPass({ timeout: 3000 })

    // Closed, the sheet is its own size again.
    await setKeyboard(page, 0)
    await expect.poll(() => sheet.boundingBox()).toEqual(before)
  })

test('moving to another field with the keyboard open brings it into view', async ({
  page,
}) => {
  await page.goto('/')
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
    .click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  const what = sheet.getByLabel('What (optional)')
  const note = sheet.getByLabel('Note (optional)')
  await what.focus()
  await setKeyboard(page, KEYBOARD)
  await note.evaluate((e: HTMLElement) => e.focus({ preventScroll: true }))
  await expect
    .poll(async () => {
      const [field, save] = await Promise.all([
        note.boundingBox(),
        sheet.getByRole('button', { name: /Save expense/ }).boundingBox(),
      ])
      const visible = page.viewportSize()!.height - KEYBOARD
      return (
        field!.y + field!.height <= save!.y && save!.y + save!.height <= visible
      )
    })
    .toBe(true)
})

test('a change of the page height alone is noticed', async ({ page }) => {
  await page.goto('/categories')
  await page.getByRole('button', { name: 'Add category' }).first().click()
  const sheet = page.getByRole('dialog', { name: 'New category' })
  await sheet.getByRole('textbox').first().focus()
  await setKeyboard(page, KEYBOARD)
  const room = () =>
    sheet.evaluate((e) => e.style.getPropertyValue('--sf-keyboard-bottom'))
  await expect.poll(room).toBe(`${KEYBOARD}px`)
  // Safari's toolbar shrinks: the page grows by 40, the visible part stays.
  await page.evaluate((covered) => {
    const height = window.innerHeight
    Object.defineProperty(window.visualViewport, 'height', {
      configurable: true,
      get: () => height - covered,
    })
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      get: () => height + 40,
    })
    window.dispatchEvent(new Event('resize'))
  }, KEYBOARD)
  await expect.poll(room).toBe(`${KEYBOARD + 40}px`)
})
