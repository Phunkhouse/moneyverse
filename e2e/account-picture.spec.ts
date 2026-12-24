import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import sharp from 'sharp'
import { E2E_STATE, E2E_STATE_PICTURES } from './env.ts'

// R-29, ADR 0013: an account shows a picture from the device instead of a drawn icon.
test.use({ storageState: E2E_STATE_PICTURES })

const unique = (word: string) => `${word} ${crypto.randomUUID().slice(0, 8)}`
const INVALID = 'The picture couldn’t be loaded. Try a PNG or JPEG.'

/** A photo as a phone takes it: larger than the server accepts, with details hidden in it. */
const photo = async () => ({
  name: 'logo.jpg',
  mimeType: 'image/jpeg',
  buffer: await sharp({
    create: {
      width: 2400,
      height: 1600,
      channels: 3,
      background: '#1f3a5f',
      noise: { type: 'gaussian', mean: 128, sigma: 60 },
    },
  })
    .withExif({ IFD0: { Copyright: 'tajne-misto' } })
    .jpeg({ quality: 95 })
    .toBuffer(),
})

async function openNew(page: Page) {
  await page.goto('/accounts')
  await page.getByRole('button', { name: 'Add account' }).click()
  return page.getByRole('dialog', { name: 'New account' })
}
const own = (sheet: Locator) =>
  sheet.getByRole('radio', { name: 'Upload' }).click()
const file = (sheet: Locator) =>
  sheet.getByLabel('A picture, such as your bank’s logo')
const save = (sheet: Locator) =>
  sheet.getByRole('button', { name: 'Save' }).click()

/** Creates an account with a picture; ends on its page. */
async function create(page: Page, name: string) {
  const sheet = await openNew(page)
  await sheet.getByLabel('Name').fill(name)
  await own(sheet)
  await file(sheet).setInputFiles(await photo())
  await expect(sheet.locator('img[src^="data:"]')).toBeVisible()
  await save(sheet)
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]{36}$/)
}
// The sheet's opening has ended; endless and scroll-driven animations never do (a11y.spec.ts).
async function settled(page: Page) {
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
async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])
}
const pictureIn = (page: Page, name: string) =>
  page.getByRole('link', { name }).locator('img')

test('a large photo becomes a small picture, only for its owner', async ({
  page,
  browser,
}) => {
  const name = unique('Makléř')
  await create(page, name)
  await page.goto('/accounts')
  const picture = pictureIn(page, name)
  await expect(picture).toBeVisible()
  await expect
    .poll(() => picture.evaluate((i: HTMLImageElement) => i.naturalWidth))
    .toBe(128)

  const src = (await picture.getAttribute('src'))!
  const answer = await page.request.get(src)
  expect(answer.headers()).toMatchObject({
    'content-type': 'image/webp',
    'cache-control': 'private, no-cache',
    'x-content-type-options': 'nosniff',
  })
  const body = await answer.body()
  expect(body.length).toBeLessThanOrEqual(32 * 1024)
  expect(body.includes('tajne-misto')).toBe(false)
  const again = await page.request.get(src, {
    headers: { 'if-none-match': answer.headers().etag },
  })
  expect(again.status()).toBe(304)

  // Another signed-in user, and nobody signed in.
  const other = await browser.newContext({ storageState: E2E_STATE })
  expect((await other.request.get(src)).status()).toBe(404)
  await other.close()
  const nobody = await browser.newContext({
    storageState: { cookies: [], origins: [] },
  })
  const refused = await nobody.request.get(src, { maxRedirects: 0 })
  expect(refused.headers()['content-type'] ?? '').not.toContain('image')
  await nobody.close()
})

test('another account can use the same picture, and give it up for an icon', async ({
  page,
}) => {
  const first = unique('Banka')
  await create(page, first)

  const second = unique('Savings')
  const sheet = await openNew(page)
  await sheet.getByLabel('Name').fill(second)
  await own(sheet)
  await sheet
    .getByRole('button', { name: new RegExp('^Picture of') })
    .first()
    .click()
  await save(sheet)
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]{36}$/)
  const address = page.url()
  await page.goto('/accounts')
  await expect(pictureIn(page, second)).toBeVisible()

  // Changing something else keeps it.
  await page.goto(address)
  await page.getByRole('button', { name: 'Edit account' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit account' })
  await edit.getByRole('radio', { name: 'Terracotta' }).click()
  await save(edit)
  await expect(edit).toBeHidden()
  await page.goto('/accounts')
  await expect(pictureIn(page, second)).toBeVisible()

  await page.goto(address)
  await page.getByRole('button', { name: 'Edit account' }).click()
  await edit.getByRole('radio', { name: 'Icon set' }).click()
  await save(edit)
  await expect(edit).toBeHidden()
  await page.goto('/accounts')
  await expect(page.getByRole('link', { name: second })).toBeVisible()
  await expect(pictureIn(page, second)).toHaveCount(0)
  await expect(pictureIn(page, first)).toBeVisible()
})

test('a picture is a round badge over the account’s colour, as large as a drawn icon (MON-85)', async ({
  page,
}) => {
  const sheet = await openNew(page)
  const mark = (img: Locator) =>
    img.evaluate((el: HTMLImageElement) => {
      const { width, height } = el.parentElement!.getBoundingClientRect()
      const probe = document.createElement('i')
      probe.style.color = 'var(--terra)'
      document.body.append(probe)
      const chosen = getComputedStyle(probe).color
      probe.remove()
      const spot = getComputedStyle(el.parentElement!, '::before')
      return {
        size: [width, height],
        picture: [el.offsetWidth, el.offsetHeight],
        round: getComputedStyle(el).borderRadius,
        chosen: spot.backgroundColor === chosen,
      }
    })
  const name = unique('Odznak')
  await sheet.getByLabel('Name').fill(name)
  await own(sheet)
  await file(sheet).setInputFiles(await photo())
  const preview = sheet.locator('img[src^="data:"]')
  const badge = { size: [38, 38], picture: [27, 27], round: '50%' }
  await expect(preview).toBeVisible()
  await settled(page)
  // The preview follows the colour as it is chosen.
  expect(await mark(preview)).toEqual({ ...badge, chosen: false })
  await sheet.getByRole('radio', { name: 'Terracotta' }).click()
  expect(await mark(preview)).toEqual({ ...badge, chosen: true })
  await save(sheet)
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]{36}$/)
  await page.goto('/accounts')
  expect(await mark(pictureIn(page, name))).toEqual({ ...badge, chosen: true })
})

test('accounts to choose from show their picture or icon, and choosing one moves none (MON-100)', async ({
  page,
}) => {
  const name = unique('Účet s dlouhým názvem na výlety')
  await create(page, name)
  await page.goto('/transactions')
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Add transaction' })
    .click()
  const sheet = page.getByRole('dialog', { name: 'New transaction' })
  await sheet.getByRole('radio', { name: 'Transfer' }).click()
  const from = sheet.getByRole('radiogroup', { name: 'From account' })
  const to = sheet.getByRole('radiogroup', { name: 'To account' })
  const chip = (group: Locator, of: string) =>
    group.locator('.sf-choice').filter({ hasText: of })
  // Read by its name alone.
  await from.getByRole('radio', { name: 'Hotovost', exact: true }).click()
  await to.getByRole('radio', { name: 'Hotovost', exact: true }).click()
  await expect(chip(from, name).locator('img')).toBeVisible()
  await expect(chip(from, 'Hotovost').locator('svg')).toBeHidden()

  const places = () =>
    sheet
      .locator('.sf-choice')
      .evaluateAll((all) =>
        (all as HTMLElement[]).map((el) => [
          el.offsetLeft,
          el.offsetTop,
          el.offsetWidth,
        ]),
      )
  await settled(page)
  const before = await places()
  // The tick takes the picture's place.
  await from.getByRole('radio', { name, exact: true }).click()
  await expect(chip(from, name).locator('img')).toBeHidden()
  await expect(chip(from, 'Hotovost').locator('svg')).toBeVisible()
  // The warning about the same account under "To account" is gone, below all these chips' places.
  const accounts = (all: number[][]) => all.slice(0, -2)
  expect(accounts(await places())).toEqual(accounts(before))

  await sheet.getByRole('button', { name: '5', exact: true }).click()
  await sheet.getByRole('button', { name: /Save transfer/ }).click()
  await expect(sheet).toBeHidden()

  // The filter has them too; a picture that cannot be loaded gives way to the drawn icon.
  await page.goto('/transactions')
  const main = page.getByRole('main')
  await expect(chip(main, name).locator('img')).toBeVisible()
  await page.route('**/api/pictures/**', (route) => route.abort())
  await page.goto('/transactions')
  await expect(chip(main, name).locator('svg')).toBeVisible()
  await expect(chip(main, name).locator('img')).toHaveCount(0)
  await main.getByRole('radio', { name, exact: true }).check()
  await expect(main.getByRole('button', { name: /Transfer/ })).toHaveCount(1)
})

test('a website gives its icon, kept with where it came from', async ({
  page,
}) => {
  // The site is made up; the server's own part is tested in website-icon.test.ts.
  const image = `data:image/webp;base64,${(
    await sharp({
      create: { width: 128, height: 128, channels: 3, background: '#e8913a' },
    })
      .webp()
      .toBuffer()
  ).toString('base64')}`
  const asked: unknown[] = []
  await page.route('**/api/website-icon', async (route) => {
    asked.push(route.request().postDataJSON())
    await route.fulfill({ json: { image, website: 'broker.example.test' } })
  })
  const name = unique('Portfolio')
  const sheet = await openNew(page)
  await sheet.getByLabel('Name').fill(name)
  await sheet.getByRole('radio', { name: 'Website' }).click()
  await sheet.getByLabel('Website address').fill('broker.example.test')
  // Enter loads the icon and does not send the form.
  await sheet.getByLabel('Website address').press('Enter')
  await expect(sheet.getByText('Icon from broker.example.test')).toBeVisible()
  await save(sheet)
  await expect(page).toHaveURL(/\/accounts\/[0-9a-f-]{36}$/)

  // The form opens where the picture came from, and keeps it.
  await page.getByRole('button', { name: 'Edit account' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit account' })
  await expect(edit.getByRole('radio', { name: 'Website' })).toBeChecked()
  await expect(edit.getByText('Icon from broker.example.test')).toBeVisible()
  await save(edit)
  await expect(edit).toBeHidden()
  await page.goto('/accounts')
  await expect(pictureIn(page, name)).toBeVisible()
  expect(asked).toEqual([{ address: 'broker.example.test' }])
})

test('an address that must not be opened gets the same words as any other failure', async ({
  page,
}) => {
  const sheet = await openNew(page)
  await sheet.getByRole('radio', { name: 'Website' }).click()
  const load = sheet.getByRole('button', { name: 'Load icon' })
  await load.click()
  await expect(sheet.getByText('Enter a website address.')).toBeVisible()
  // The real server answers here, without asking anyone.
  for (const address of ['localhost', '127.0.0.1', 'https://10.0.0.1/']) {
    await sheet.getByLabel('Website address').fill(address)
    const answered = page.waitForResponse('**/api/website-icon')
    await load.click()
    expect((await answered).status()).toBe(422)
    await expect(
      sheet.getByText('The icon couldn’t be loaded. Upload a picture instead.'),
    ).toBeVisible()
  }
  const signedOut = await page.request.post('/api/website-icon', {
    headers: { cookie: '' },
    data: { address: 'localhost' },
    maxRedirects: 0,
  })
  expect(signedOut.ok()).toBe(false)
  await settled(page)
  await noViolations(page)
})

test('says so when a file is no picture, and has no accessibility problems', async ({
  page,
}) => {
  const sheet = await openNew(page)
  await own(sheet)
  await file(sheet).setInputFiles({
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: Buffer.from('ahoj'),
  })
  await expect(sheet.getByText(INVALID)).toBeVisible()
  await settled(page)
  await noViolations(page)

  // The next one is fine, and the message goes away.
  await file(sheet).setInputFiles(await photo())
  await expect(sheet.locator('img[src^="data:"]')).toBeVisible()
  await expect(sheet.getByText(INVALID)).toHaveCount(0)
})
