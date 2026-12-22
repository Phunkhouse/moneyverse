import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import sharp from 'sharp'
import { E2E_STATE, E2E_STATE_PICTURES } from './env.ts'

// R-29, ADR 0013: an account shows a picture from the device instead of a drawn icon.
test.use({ storageState: E2E_STATE_PICTURES })

const unique = (word: string) => `${word} ${crypto.randomUUID().slice(0, 8)}`
const INVALID = 'Obrázek se nepodařilo načíst. Zkuste PNG nebo JPEG.'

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
  await page.goto('/ucty')
  await page.getByRole('button', { name: 'Přidat účet' }).click()
  return page.getByRole('dialog', { name: 'Nový účet' })
}
const own = (sheet: Locator) =>
  sheet.getByRole('radio', { name: 'Vlastní obrázek' }).click()
const file = (sheet: Locator) => sheet.getByLabel('Obrázek, třeba logo banky')
const save = (sheet: Locator) =>
  sheet.getByRole('button', { name: 'Uložit' }).click()

/** Creates an account with a picture; ends on its page. */
async function create(page: Page, name: string) {
  const sheet = await openNew(page)
  await sheet.getByLabel('Název').fill(name)
  await own(sheet)
  await file(sheet).setInputFiles(await photo())
  await expect(sheet.locator('img[src^="data:"]')).toBeVisible()
  await save(sheet)
  await expect(page).toHaveURL(/\/ucty\/[0-9a-f-]{36}$/)
}
const pictureIn = (page: Page, name: string) =>
  page.getByRole('link', { name }).locator('img')

test('a large photo becomes a small picture, only for its owner', async ({
  page,
  browser,
}) => {
  const name = unique('Makléř')
  await create(page, name)
  await page.goto('/ucty')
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

  const second = unique('Spoření')
  const sheet = await openNew(page)
  await sheet.getByLabel('Název').fill(second)
  await own(sheet)
  await sheet
    .getByRole('button', { name: new RegExp('^Obrázek účtu') })
    .first()
    .click()
  await save(sheet)
  await expect(page).toHaveURL(/\/ucty\/[0-9a-f-]{36}$/)
  const address = page.url()
  await page.goto('/ucty')
  await expect(pictureIn(page, second)).toBeVisible()

  // Changing something else keeps it.
  await page.goto(address)
  await page.getByRole('button', { name: 'Upravit účet' }).click()
  const edit = page.getByRole('dialog', { name: 'Upravit účet' })
  await edit.getByRole('radio', { name: 'Terakotová' }).click()
  await save(edit)
  await expect(edit).toBeHidden()
  await page.goto('/ucty')
  await expect(pictureIn(page, second)).toBeVisible()

  await page.goto(address)
  await page.getByRole('button', { name: 'Upravit účet' }).click()
  await edit.getByRole('radio', { name: 'Ze sady' }).click()
  await save(edit)
  await expect(edit).toBeHidden()
  await page.goto('/ucty')
  await expect(page.getByRole('link', { name: second })).toBeVisible()
  await expect(pictureIn(page, second)).toHaveCount(0)
  await expect(pictureIn(page, first)).toBeVisible()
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
  // The sheet's opening has ended; endless and scroll-driven animations never do (a11y.spec.ts).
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
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(violations).toEqual([])

  // The next one is fine, and the message goes away.
  await file(sheet).setInputFiles(await photo())
  await expect(sheet.locator('img[src^="data:"]')).toBeVisible()
  await expect(sheet.getByText(INVALID)).toHaveCount(0)
})
