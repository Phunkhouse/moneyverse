import { writeFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { E2E_STATE_EMPTY } from './env.ts'

// AC-13 with invented data: download everything, import it into an empty ledger.

test('downloads all data and imports it into an empty ledger (AC-13)', async ({
  page,
  browser,
}, testInfo) => {
  await page.goto('/data')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download file' }).click(),
  ])
  expect(download.suggestedFilename()).toMatch(
    /^moneyverse-\d{4}-\d{2}-\d{2}\.json$/,
  )
  const path = testInfo.outputPath('export.json')
  await download.saveAs(path)
  const file = JSON.parse(
    await (await import('node:fs/promises')).readFile(path, 'utf8'),
  )
  expect(file).toMatchObject({ format: 'moneyverse-export', version: 1 })
  expect(file.accounts.map((a: { name: string }) => a.name)).toEqual(
    expect.arrayContaining(['Běžný účet', 'Karta', 'Fond']),
  )

  // A second user with nothing in the app imports the file.
  const empty = await browser.newContext({ storageState: E2E_STATE_EMPTY })
  const other = await empty.newPage()
  await other.goto('/data')
  await other.getByLabel('JSON file').setInputFiles(path)
  await other.getByRole('button', { name: 'Upload data' }).click()
  await expect(
    other.getByText(/^Uploaded: 3 accounts, 3 categories/),
  ).toBeVisible()
  await other.goto('/accounts')
  await expect(other.getByRole('link', { name: /Běžný účet/ })).toBeVisible()
  await expect(other.getByRole('link', { name: /Fond/ })).toBeVisible()
  await empty.close()

  // The original user already has data, so the same file is refused there.
  await page.getByLabel('JSON file').setInputFiles(path)
  await page.getByRole('button', { name: 'Upload data' }).click()
  await expect(page.getByText('The app already has data')).toBeVisible()
})

test('refuses a file that is not a moneyverse export', async ({
  browser,
}, testInfo) => {
  const path = testInfo.outputPath('wrong.json')
  await writeFile(path, JSON.stringify({ hello: 'world' }))
  const empty = await browser.newContext({ storageState: E2E_STATE_EMPTY })
  const page = await empty.newPage()
  await page.goto('/data')
  await expect(page.getByText('Choose file', { exact: true })).toBeVisible()
  // Without a file, the app says so in Czech.
  await page.getByRole('button', { name: 'Upload data' }).click()
  await expect(page.getByText('Choose a file.')).toBeVisible()
  await page.getByLabel('JSON file').setInputFiles(path)
  await expect(page.getByText('wrong.json')).toBeVisible()
  await page.getByRole('button', { name: 'Upload data' }).click()
  await expect(
    page.getByText('This isn’t a valid moneyverse file'),
  ).toBeVisible()
  // The form is empty again after an attempt, and says so.
  await expect(page.getByText('No file chosen')).toBeVisible()
  await empty.close()
})

test('says that a file is too large without sending it', async ({
  browser,
}, testInfo) => {
  const path = testInfo.outputPath('large.json')
  await writeFile(path, ' '.repeat(4_400_001))
  const empty = await browser.newContext({ storageState: E2E_STATE_EMPTY })
  const page = await empty.newPage()
  await page.goto('/data')
  const sent: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST') sent.push(request.url())
  })
  await page.getByLabel('JSON file').setInputFiles(path)
  await page.getByRole('button', { name: 'Upload data' }).click()
  await expect(page.getByText('The file is larger than 4.4 MB.')).toBeVisible()
  expect(sent).toEqual([])
  await empty.close()
})

test('the download needs a valid session', async ({ playwright }) => {
  const anonymous = await playwright.request.newContext({
    baseURL: test.info().project.use.baseURL,
    extraHTTPHeaders: { cookie: 'better-auth.session_token=forged.value' },
  })
  const response = await anonymous.get('/api/export', { maxRedirects: 0 })
  expect(response.status()).toBe(401)
  await anonymous.dispose()
})
