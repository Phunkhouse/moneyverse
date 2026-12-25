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

  await page.goto('/charts')
  const main = page.getByRole('main')
  await expect(main.getByText(figure, { exact: true }).first()).toBeVisible()

  // Keyboard: focus the graph, and the left arrow selects today.
  const graph = page.getByRole('group', { name: 'Net worth', exact: true })
  await graph.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(graph.getByRole('status')).toContainText(figure)
})

test('net worth has its own periods, and any two days (AC-7)', async ({
  page,
}) => {
  await page.goto('/charts')
  const main = page.getByRole('main')
  const graph = page.getByRole('group', { name: 'Net worth', exact: true })
  const periods = page.getByRole('radiogroup', { name: 'Net worth period' })
  const days = graph.locator('tbody tr')
  await expect(periods.getByRole('radio', { name: '3 months' })).toBeChecked()
  const before = await days.count()

  await periods.getByRole('radio', { name: '1 month' }).check({ force: true })
  await expect(main.getByText(/ in 1 month/).first()).toBeVisible()
  expect(await days.count()).toBeLessThan(before)
  const last = await days.last().innerText()

  // The other sections keep their own range.
  const spending = page.getByRole('group', { name: 'Spending per month' })
  const months = await spending.locator('tbody tr').count()
  await periods.getByRole('radio', { name: 'All time' }).check({ force: true })
  await expect(main.getByText(/ since \d/).first()).toBeVisible()
  expect(await days.last().innerText()).toBe(last)
  await expect(spending.locator('tbody tr')).toHaveCount(months)
  await page
    .getByRole('radiogroup', { name: 'Period', exact: true })
    .getByRole('radio', { name: '6 months' })
    .check({ force: true })
  await expect(spending.locator('tbody tr')).toHaveCount(6)
  await expect(
    page.getByText('Total for 6 months').filter({ visible: true }),
  ).toBeVisible()

  // Custom opens on what was shown, and a later start shortens it.
  await periods.getByRole('radio', { name: 'Custom' }).check({ force: true })
  expect(await days.last().innerText()).toBe(last)
  const today = await page.locator('input[type=date]').last().inputValue()
  const from = new Date(Date.parse(today) - 9 * 86_400_000)
    .toISOString()
    .slice(0, 10)
  await page.locator('input[type=date]').first().fill(from)
  await expect(days).toHaveCount(10)
  expect(await days.last().innerText()).toBe(last)
})

test('net worth by account has a layer and an amount for each (AC-7)', async ({
  page,
}) => {
  await page.goto('/charts')
  const main = page.getByRole('main')
  await page
    .getByRole('radiogroup', { name: 'What to show' })
    .getByRole('radio', { name: 'Accounts' })
    .check({ force: true })
  const graph = page.getByRole('group', { name: 'Net worth by account' })
  const list = main.getByRole('list', { name: 'Accounts in the graph' })
  const accounts = await list.getByRole('button').count()
  expect(accounts).toBeGreaterThan(2)
  await expect(graph.locator('thead th')).toHaveCount(accounts + 2)

  // On the last day the accounts add up to net worth; amounts are read without their cents.
  const cells = await graph
    .locator('tbody tr')
    .last()
    .locator('td')
    .allInnerTexts()
  const [total, ...parts] = cells.map((text) =>
    text === '—' ? 0 : Math.round(Number(text.replace(/[^\d.-]/g, '')) * 100),
  )
  expect(parts.reduce((sum, part) => sum + part, 0)).toBe(total)

  // Pointing at a day changes the amounts under the graph with the one above it.
  const box = (await graph.locator('svg').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await expect(
    main.locator('p').filter({ hasText: /^\d+ [A-Z][a-z]+( \d{4})?: / }),
  ).toBeVisible()
  await page.mouse.move(0, 0)

  // One account stands out until it is tapped again.
  const first = list.getByRole('button').first()
  await first.click()
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  await first.click()
  await expect(first).toHaveAttribute('aria-pressed', 'false')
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
