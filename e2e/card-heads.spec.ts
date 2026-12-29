import { expect, test, type Page } from '@playwright/test'
import { E2E_STATE_CZECH, E2E_STATE_ENGLISH, E2E_URL } from './env.ts'

// MON-129: a card's title is the link to its page, and its corner has only actions, as soft pills.
// Every head is as high as a pill, so titles stand level in all cards.

/** What breaks the pattern on the page now, in words. */
const broken = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = []
    const name = (el: Element) =>
      el.getAttribute('aria-label') ?? el.textContent!.trim()
    /** Whether a press this far above and below the middle still counts. */
    const pressed = (el: Element) => {
      el.scrollIntoView({ block: 'center' })
      const box = el.getBoundingClientRect()
      return [-21, 21].every((by) => {
        const hit = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + box.height / 2 + by,
        )
        return hit !== null && el.contains(hit)
      })
    }

    for (const el of document.querySelectorAll(':is(a, button) :is(a, button)'))
      found.push(`inside another link or button: ${name(el)}`)

    for (const head of document.querySelectorAll('main section > header')) {
      if (!head.getClientRects().length) continue
      const box = head.getBoundingClientRect()
      const title = head.querySelector('h2')!
      const line = title.getBoundingClientRect()
      const middle = line.top + line.height / 2 - box.top
      // A longer title may take more lines.
      if (box.height < 32 || Math.abs(middle - box.height / 2) > 0.5)
        found.push(`not level: ${name(title)}`)
      const card = head.parentElement!
      const { paddingTop, paddingLeft } = getComputedStyle(card)
      const at = card.getBoundingClientRect()
      // On a phone some cards are only a part of the page.
      if (
        paddingTop !== '0px' &&
        (Math.abs(box.top - at.top - parseFloat(paddingTop) - 1) > 0.5 ||
          Math.abs(box.left - at.left - parseFloat(paddingLeft) - 1) > 0.5)
      )
        found.push(`not as far from the card's edge: ${name(title)}`)
      for (const el of head.querySelectorAll('a, button, .sf-segmented')) {
        // The sheet a button opens is beside it, closed.
        if (!el.getClientRects().length) continue
        const { left, right, height } = el.getBoundingClientRect()
        if (left < box.left - 1 || right > box.right + 1)
          found.push(`reaches out of the head: ${name(el)}`)
        if (el.matches('a')) {
          if (!el.closest('h2')) found.push(`a link in the corner: ${name(el)}`)
          if (getComputedStyle(el).textDecorationLine !== 'none')
            found.push(`underlined: ${name(el)}`)
          if (!pressed(el)) found.push(`hard to press: ${name(el)}`)
        } else if (el.matches('button')) {
          if (!el.textContent!.trim()) found.push(`only an icon: ${name(el)}`)
          if (height !== 32) found.push(`${height}px high: ${name(el)}`)
          if (!pressed(el)) found.push(`hard to press: ${name(el)}`)
        }
      }
    }
    if (document.documentElement.scrollWidth > innerWidth)
      found.push('wider than the screen')
    return found
  })

for (const { name, state, lang, width } of [
  { name: 'English', state: E2E_STATE_ENGLISH, lang: 'en-GB', width: 1280 },
  { name: 'Czech', state: E2E_STATE_CZECH, lang: 'cs', width: 320 },
])
  test.describe(`${name}, ${width} px`, () => {
    test.use({ storageState: state, viewport: { width, height: 900 } })
    test.beforeEach(({ context }) =>
      context.addCookies([
        { name: 'mv-lang', value: lang.slice(0, 2), url: E2E_URL },
      ]),
    )

    test('card heads have a linked title and pills', async ({ page }) => {
      for (const path of [
        '/',
        '/plan',
        '/plan?view=calendar',
        '/accounts',
        '/charts',
        // On a computer it has Settings' compact groups beside it, which are lower.
        ...(width < 760 ? ['/categories'] : []),
      ]) {
        await page.goto(path)
        await page.waitForLoadState('networkidle')
        await expect(page.locator('html')).toHaveAttribute('lang', lang)
        expect(await broken(page), path).toEqual([])
      }
    })
  })

test.describe('titles that lead somewhere', () => {
  test.use({ storageState: E2E_STATE_ENGLISH })

  test('say where, and open it with the keyboard', async ({ page }) => {
    const main = page.getByRole('main')
    for (const { title, url } of [
      { title: /^Accounts \d+$/, url: '/accounts' },
      { title: /^\w+ budget\b.*Budgets$/, url: '/plan' },
      { title: /^Coming up.*Calendar$/, url: '/plan?view=calendar' },
    ]) {
      await page.goto('/')
      const link = main
        .getByRole('heading', { level: 2 })
        .getByRole('link', { name: title })
      await link.focus()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(url)
    }
  })

  test('the net worth switch is pressed above and below its fill too', async ({
    page,
  }) => {
    await page.goto('/charts')
    const accounts = page.getByRole('main').getByRole('radio', {
      name: 'Accounts',
    })
    await accounts.scrollIntoViewIfNeeded()
    const box = (await accounts.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    await page.mouse.click(box.x + box.width / 2, box.y + 1)
    await expect(accounts).toBeChecked()
  })
})
