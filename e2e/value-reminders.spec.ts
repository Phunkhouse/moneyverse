import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { addMonths, todayInPrague } from '../src/server/money/calendar.ts'
import { E2E_STATE_REMINDERS } from './env.ts'

// R-9 with invented data: three funds with a value from two months ago, asking monthly, twice a
// year and never. Every change is undone, so the order and retries don't matter.
test.use({ storageState: E2E_STATE_REMINDERS })

const lastValue = addMonths(todayInPrague().slice(0, 7), -2)
const monthName = (month: string) =>
  new Intl.DateTimeFormat('cs-CZ', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`))

test('only accounts that are due are in the reminder and among the fields', async ({
  page,
}) => {
  await page.goto('/')
  await expect(
    page.getByText('U 1 účtu zatím chybí.').filter({ visible: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Zadat', exact: true }).click()

  const sheet = page.getByRole('dialog', { name: 'Hodnoty investic' })
  await expect(sheet.getByRole('textbox')).toHaveCount(1)
  await expect(sheet.getByLabel('Fond měsíční')).toBeFocused()
  await expect(sheet.getByText('Zadáno 0 z 1')).toBeVisible()
  await expect(
    sheet.getByText(
      `Pololetně · další za ${monthName(addMonths(lastValue, 6))}`,
    ),
  ).toBeVisible()
  await expect(sheet.getByText('Bez připomínky')).toBeVisible()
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

  // One can be entered anyway: it moves among the fields, with the focus in its own.
  await sheet
    .getByRole('button', { name: 'Zadat teď: Penzijní spoření' })
    .click()
  const pension = sheet.getByLabel('Penzijní spoření')
  await expect(pension).toBeFocused()
  await expect(sheet.getByText('Zadáno 0 ze 2')).toBeVisible()
  await pension.fill('12 000')
  await sheet.getByRole('button', { name: /Uložit hodnoty/ }).click()
  const status = page.getByRole('status')
  await status
    .filter({ hasText: 'Uloženo 1 hodnota' })
    .getByRole('button', { name: 'Zpět' })
    .click()
  await expect(status.filter({ hasText: 'Vráceno zpět' })).toBeVisible()
})

test('how often an account asks is set on its page, with Undo', async ({
  page,
}) => {
  await page.goto('/ucty')
  await page.getByRole('link', { name: /^Fond měsíční/ }).click()
  const main = page.getByRole('main')
  const often = (name: string) => main.getByRole('radio', { name, exact: true })
  const missing = main.getByText(/^Chybí hodnota za/)
  await expect(often('Měsíčně')).toBeChecked()
  await expect(missing).toBeVisible()

  // Counted from the last value, so nothing is due any more.
  await often('Čtvrtletně').check()
  await expect(
    main.getByText(
      `Další hodnota je na řadě za ${monthName(addMonths(lastValue, 3))}.`,
    ),
  ).toBeVisible()
  await expect(missing).toHaveCount(0)

  const message = (name: string) =>
    page.getByRole('status').filter({ hasText: `Připomínka hodnoty: ${name}` })
  await expect(message('čtvrtletně')).toBeVisible()
  await page.reload()
  await expect(often('Čtvrtletně')).toBeChecked()

  await often('Měsíčně').check()
  await expect(missing).toBeVisible()
  await often('Nikdy').check()
  await expect(missing).toHaveCount(0)
  await expect(main.getByText(/^Účet si o hodnotu neřekne/)).toBeVisible()
  // By its words: the message before it may still be fading out.
  await message('nikdy').getByRole('button', { name: 'Zpět' }).click()
  await expect(often('Měsíčně')).toBeChecked()
  await expect(missing).toBeVisible()
})
