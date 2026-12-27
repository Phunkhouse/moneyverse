import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

/**
 * Waits until what is opening or fading in has ended. Left out is what never ends: scroll-driven
 * animations, such as the fades at the ends of a segmented row (Subfloor), and endless ones, such as
 * the spinner every Subfloor button keeps hidden for when it is busy.
 */
export async function settled(page: Page) {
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
}

/**
 * Automated accessibility checks (axe) on the page as it is now: WCAG 2.1 A and AA, or also axe's
 * own best practices. Every test runs axe through this: contrast measured halfway through a fade
 * fails for no real reason (MON-95).
 */
export async function expectAccessible(
  page: Page,
  { bestPractices = false } = {},
) {
  await settled(page)
  // After an action refreshes the page, its title can come in up to 300 ms after the rest: React
  // holds back what arrives late. A page that never gets one still fails here.
  await expect(page).toHaveTitle(/\S/)
  // The Next.js development indicator is not part of the app; production builds have none.
  const axe = new AxeBuilder({ page }).exclude('nextjs-portal')
  if (!bestPractices) axe.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
  const { violations } = await axe.analyze()
  const summary = violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.nodes
        .map((n) => `${n.target.join(' ')}: ${n.failureSummary}`)
        .join('\n')}`,
  )
  expect(summary).toEqual([])
}
