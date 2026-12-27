import { expect, test, type Page } from '@playwright/test'
import { E2E_STATE_ENGLISH } from './env.ts'

// MON-91: every text line is a whole number of pixels high, or Chromium can draw words beside an
// icon up to a pixel off (Subfloor's consumer-rules.md; src/ui/styles/_lines.scss does the rounding).
test.use({ storageState: E2E_STATE_ENGLISH })

/** Every text and field in view whose lines are not whole pixels, with its size and height. */
const notWhole = (page: Page) =>
  page.evaluate(() => {
    // Radio buttons and checkboxes hold no words.
    const fields = 'input:not([type=radio], [type=checkbox]), select, textarea'
    const found = new Set<string>()
    /** The height a line of this text really gets: its style says 19px for 18.98 too. */
    const drawn = (e: Element) => {
      const line = document.createElement('i')
      line.style.cssText =
        'all: unset; display: block; position: absolute; font: inherit'
      line.textContent = 'x'
      e.append(line)
      const height = parseFloat(getComputedStyle(line).height)
      line.remove()
      return height
    }
    for (const e of document.body.querySelectorAll('*')) {
      const hasText = [...e.childNodes].some(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim(),
      )
      if (!hasText && !e.matches(fields)) continue
      // Words in a drawing have no lines, and what is not shown has no height.
      if (e.closest('svg, script, style, noscript')) continue
      if (!e.getClientRects().length) continue
      const { fontSize, lineHeight } = getComputedStyle(e)
      const height = e.matches(fields) ? parseFloat(lineHeight) : drawn(e)
      // Chromium lays out in 64ths of a pixel, and one of them short moves the words up.
      if (Math.abs(height - Math.round(height)) < 0.01) continue
      found.add(
        `${e.tagName.toLowerCase()}.${e.getAttribute('class')}: ${fontSize} / ${height}px`,
      )
    }
    return [...found]
  })

const SCREENS = [
  '/',
  '/accounts',
  '/categories',
  '/transactions',
  '/plan',
  '/plan?view=calendar',
  '/charts',
  '/data',
  '/settings',
  '/settings/appearance',
  '/settings/language',
  '/settings/currency',
  '/settings/month',
  '/settings/devices',
  '/none',
  '/offline',
]

const SHEETS = [
  { path: '/transactions', open: 'Add transaction' },
  { path: '/accounts', open: 'Add account' },
  { path: '/accounts', open: 'Enter' },
  { path: '/accounts', open: 'Change order' },
  { path: '/categories', open: 'Add category' },
  { path: '/plan', open: 'New budget' },
  { path: '/plan?view=calendar', open: 'Add payment' },
]

// The key figures' size follows the width of a phone, so more than one.
for (const width of [320, 375, 1200])
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('text on every screen has whole lines', async ({ page }) => {
      for (const path of SCREENS) {
        await page.goto(path)
        await expect(
          page.getByRole('heading', { level: 1 }).first(),
        ).toBeAttached()
        await page.waitForLoadState('networkidle')
        expect(await notWhole(page), path).toEqual([])
      }
      await page.goto('/accounts')
      await page.locator('main a[href^="/accounts/"]').first().click()
      await expect(page).toHaveURL(/\/accounts\/.+/)
      await page.waitForLoadState('networkidle')
      expect(await notWhole(page), 'an account').toEqual([])
    })

    test('text on every sheet has whole lines', async ({ page }) => {
      for (const { path, open } of SHEETS) {
        await page.goto(path)
        await page
          .getByRole('button', { name: open, exact: true })
          .filter({ visible: true })
          .first()
          .click()
        await expect(page.getByRole('dialog')).toBeVisible()
        expect(await notWhole(page), open).toEqual([])
      }
    })

    test.describe('signed out', () => {
      test.use({ storageState: { cookies: [], origins: [] } })

      test('text before signing in has whole lines', async ({ page }) => {
        for (const path of ['/sign-in', '/invite']) {
          await page.goto(path)
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
          expect(await notWhole(page), path).toEqual([])
        }
      })
    })
  })
