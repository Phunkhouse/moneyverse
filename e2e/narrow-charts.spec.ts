import { expect, test } from '@playwright/test'
import { formatsFor, type IsoDate } from '../src/ui/format.ts'
import { E2E_STATE_CZECH, E2E_STATE_ENGLISH } from './env.ts'

// MON-117: on narrow phones nothing in a chart reaches past the screen or lies on something else.

for (const width of [320, 390])
  test.describe(`${width} px wide`, () => {
    test.use({ viewport: { width, height: 812 } })

    test('a tooltip stays on the screen for every month', async ({ page }) => {
      await page.goto('/charts')
      for (const range of ['6 months', '12 months']) {
        // A choice made before the page reacts to clicks is set back, so it is made again.
        await expect(async () => {
          await page
            .getByRole('radiogroup', { name: 'Period', exact: true })
            .getByRole('radio', { name: range })
            .check({ force: true, timeout: 1000 })
          await expect(
            page
              .getByRole('group', { name: 'Spending per month' })
              .locator('tbody tr'),
          ).toHaveCount(parseInt(range), { timeout: 1000 })
        }).toPass()
        for (const name of ['Spending per month', 'Income and spending']) {
          const chart = page.getByRole('group', { name })
          const months = chart.locator('tbody tr')
          await expect(months).toHaveCount(parseInt(range))
          await chart.focus()
          for (let i = 0; i < parseInt(range); i++) {
            await page.keyboard.press('ArrowLeft')
            const tip = (await chart.getByRole('status').boundingBox())!
            const where = `${name}, ${range}, ${i} from the last`
            expect(tip.x, where).toBeGreaterThanOrEqual(0)
            expect(tip.x + tip.width, where).toBeLessThanOrEqual(width)
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth),
              where,
            ).toBe(width)
          }
        }
      }
    })
  })

for (const [language, storageState, today] of [
  ['en', E2E_STATE_ENGLISH, 'Today'],
  ['cs', E2E_STATE_CZECH, 'Dnes'],
] as const)
  test.describe(`the budget chart in ${language}`, () => {
    test.use({ storageState, viewport: { width: 320, height: 812 } })

    test('"Today" lies on neither date on any day of any month', async ({
      page,
    }) => {
      await page.goto('/plan')
      const now = page
        .locator('main p[aria-hidden], main [aria-hidden] p')
        .locator('b')
        .filter({ hasText: today })
      await expect(now).toBeVisible()
      const { formatDayAxis } = formatsFor(language)
      const months = Array.from({ length: 12 }, (_, i) => {
        const days = new Date(Date.UTC(2027, i + 1, 0)).getUTCDate()
        const month = `2027-${String(i + 1).padStart(2, '0')}`
        return {
          days,
          first: formatDayAxis(`${month}-01` as IsoDate),
          last: formatDayAxis(`${month}-${days}` as IsoDate),
        }
      })
      // The page can only show the real today, so the chart is told every other day.
      const { wrong, shown } = await now.evaluate((b, months) => {
        const row = b.parentElement!
        const [first, last] = row.querySelectorAll('span')
        const edge = row.getBoundingClientRect()
        const wrong: string[] = []
        const shown = { first: 0, last: 0 }
        for (const month of months) {
          first.textContent = month.first
          last.textContent = month.last
          for (let day = 1; day <= month.days; day++) {
            row.style.setProperty('--at', String(day / month.days))
            const at = b.getBoundingClientRect()
            const [f, l] = [first, last].map((e) => e.getBoundingClientRect())
            const where = `${day} of ${month.first} to ${month.last}`
            if (f.width && at.left - f.right < 4) wrong.push(`first: ${where}`)
            if (l.width && l.left - at.right < 4) wrong.push(`last: ${where}`)
            if (at.left < edge.left - 0.5 || at.right > edge.right + 0.5)
              wrong.push(`past the edge: ${where}`)
            for (const e of [first, last])
              if (e.clientWidth && e.clientWidth < e.scrollWidth)
                wrong.push(`cut: ${where}`)
            if (f.width) shown.first++
            if (l.width) shown.last++
          }
        }
        return { wrong, shown }
      }, months)
      expect(wrong).toEqual([])
      // Around the middle of a month there is room for both.
      expect(shown.first).toBeGreaterThan(12 * 14)
      expect(shown.last).toBeGreaterThan(12 * 14)
    })
  })
