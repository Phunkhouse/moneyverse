import { expect, test } from '@playwright/test'
import { E2E_STATE_LIST } from './env.ts'

// AC-7 and R-10 to R-12 with invented data from global-setup.ts.

test('Overview gives net worth in one line, the same as the chart on Charts (AC-7)', async ({
  page,
}) => {
  await page.goto('/')
  const strip = page.getByRole('main').getByRole('link', { name: /^Net worth/ })
  await expect(strip).toHaveAttribute('href', '/accounts')
  const [figure] = /-?\d[\d\s]*Kč/.exec(await strip.innerText())!

  // Keyboard: focus the chart, and the left arrow selects the latest month.
  await page.goto('/charts')
  const chart = page.getByRole('group', {
    name: 'What your net worth is made of',
  })
  await chart.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(chart.getByRole('status')).toContainText(figure)
})

test('Grafy splits net worth into the account groups, with exact values on hover (AC-7)', async ({
  page,
}) => {
  await page.goto('/charts')
  const composition = page.getByRole('group', {
    name: 'What your net worth is made of',
  })
  await expect(composition).toBeVisible()

  // Hover: a tooltip with the month, net worth and what it is made of.
  const box = (await composition.locator('svg').boundingBox())!
  await page.mouse.move(box.x + box.width - 20, box.y + box.height / 2)
  const tip = composition.getByRole('status')
  for (const name of ['Net worth', 'Everyday', 'Investments', 'Debts'])
    await expect(tip).toContainText(name)

  // Every value is also in a table for screen readers.
  await expect(composition.locator('table caption')).toHaveText(
    'What your net worth is made of',
  )

  // The range changes how many months every chart shows.
  const spending = page.getByRole('group', { name: 'Spending per month' })
  await page.getByRole('radio', { name: '6 months' }).check()
  for (const chart of [composition, spending])
    await expect(chart.locator('tbody tr')).toHaveCount(6)
  await expect(
    page.getByText('Total for 6 months').filter({ visible: true }),
  ).toBeVisible()
})

test.describe('Grafy’s spending', () => {
  // This ledger is never changed by a test, so its sums can be checked.
  test.use({ storageState: E2E_STATE_LIST })

  test('compares this month with the average, and what came in with what went out', async ({
    page,
  }) => {
    await page.goto('/charts')
    const food = page.getByRole('listitem').filter({ hasText: 'Jídlo' })
    await expect(food).toContainText(/500\sKč/)
    await expect(food).toContainText(/average \d+\sKč/)
    await expect(food).toContainText(/\+\d[\d\s]*%/)
    await expect(
      page.getByText(/^You saved/).filter({ visible: true }),
    ).toHaveText(/of income\.$/)
  })
})
