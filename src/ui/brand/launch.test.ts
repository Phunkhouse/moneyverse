import { readdir, readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { expect, test } from 'vitest'
import { LAUNCH_SCREENS, LAUNCH_THEMES, launchImage } from './launch.ts'
import { openingPage } from './opening.ts'

const ICONS = new URL('../../../public/icons/', import.meta.url)
const images = LAUNCH_SCREENS.flatMap((screen) =>
  LAUNCH_THEMES.map((theme) => launchImage(screen, theme)),
)

// iOS shows nothing at all for an image that is a pixel off, and says so nowhere.
test.each(images)('$file has the size of its screen', async (image) => {
  const { width, height } = await sharp(
    await sharp(new URL(image.file, ICONS).pathname).toBuffer(),
  ).metadata()
  expect({ width, height }).toEqual({
    width: image.width,
    height: image.height,
  })
})

test('every launch image is in use', async () => {
  const files = await readdir(new URL('launch/', ICONS))
  expect(files.map((file) => `launch/${file}`).sort()).toEqual(
    images.map(({ file }) => file).sort(),
  )
})

test('the stored opening screen is the one in the code', async () => {
  const file = new URL('../../../public/opening.html', import.meta.url)
  expect(await readFile(file, 'utf8')).toBe(openingPage())
})
