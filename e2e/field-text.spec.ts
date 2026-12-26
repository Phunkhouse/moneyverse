import { expect, test, type Locator } from '@playwright/test'
import { E2E_STATE_ENGLISH } from './env.ts'

// MON-121: a field's letters are drawn at the size the design asks for, while its font size stays at
// 16 px: on anything smaller, iOS zooms the page in.
test.use({ storageState: E2E_STATE_ENGLISH })

/** The font size, and the size its letters are drawn at: by their height, as font-size-adjust sets it. */
const text = (part: Locator) =>
  part.evaluate((el) => {
    const { fontSize, fontSizeAdjust } = getComputedStyle(el)
    const set = parseFloat(fontSize)
    const ratio = parseFloat(
      getComputedStyle(el).getPropertyValue('--sf-field-font-aspect'),
    )
    const adjust = parseFloat(fontSizeAdjust)
    return {
      set,
      drawn: Number.isNaN(adjust)
        ? set
        : Math.round((set * adjust * 10) / ratio) / 10,
    }
  })

test('the date is as large as the chips beside it, other fields as the rest of the form', async ({
  page,
}) => {
  await page.goto('/')
  const add = page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
  await expect(add).not.toHaveAttribute('aria-disabled', 'true')
  await add.click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  const chip = await text(sheet.getByText('Yesterday', { exact: true }))
  expect(
    await text(sheet.getByRole('textbox', { name: 'Pick a date' })),
  ).toEqual({
    set: 16,
    drawn: chip.drawn,
  })
  for (const label of ['Description (optional)', 'Note (optional)'])
    expect(await text(sheet.getByLabel(label))).toEqual({ set: 16, drawn: 15 })
})

test('the ratio that sizes the letters is the one of the font', async ({
  page,
  browserName,
}) => {
  // On Linux, WebKit answers with the number stored for the smallest optical size (0.526).
  test.skip(browserName === 'webkit', 'the font is the same in every browser')
  await page.goto('/')
  const { ratio, measured } = await page.evaluate(async () => {
    const root = getComputedStyle(document.documentElement)
    const probe = document.createElement('span')
    // At a field's font size: the optical size changes the letters' height.
    probe.style.cssText =
      'position: absolute; font-size: 16px; font-weight: 400; width: 100ex'
    probe.textContent = 'x'
    document.body.append(probe)
    await document.fonts.load(
      `16px ${getComputedStyle(probe).fontFamily.split(',')[0]}`,
    )
    return {
      ratio: Number(root.getPropertyValue('--sf-field-font-aspect')),
      measured: probe.getBoundingClientRect().width / 100 / 16,
    }
  })
  expect(measured).toBeCloseTo(ratio, 2)
})
