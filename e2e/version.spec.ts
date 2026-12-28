import { expect, test } from '@playwright/test'
import { E2E_COMMIT, E2E_STATE_CZECH, E2E_STATE_ENGLISH } from './env.ts'

// R-35: the version in use leads to its commit.
for (const [language, state, name] of [
  [
    'English',
    E2E_STATE_ENGLISH,
    /^Version \d+\.\d+\.123 · 0123456 · \d{1,2} \p{L}+ \d{4}$/u,
  ],
  [
    'Czech',
    E2E_STATE_CZECH,
    /^Verze \d+\.\d+\.123 · 0123456 · \d{1,2}\.\s\d{1,2}\.\s\d{4}$/,
  ],
] as const)
  test.describe(`in ${language}`, () => {
    test.use({ storageState: state })

    test('Settings ends with the version and links to its commit', async ({
      page,
    }) => {
      await page.goto('/settings')
      await expect(
        page.getByRole('main').getByRole('link', { name }),
      ).toHaveAttribute(
        'href',
        `https://github.com/Phunkhouse/moneyverse/commit/${E2E_COMMIT}`,
      )
    })
  })
