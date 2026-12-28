// Renders the app icons (public/icons/, src/app/icon.svg, apple-icon.png and favicon.ico), the
// launch images (public/icons/launch/, listed in src/ui/brand/launch.ts) and the logo files in docs/design/brand/logo/ from the mark in src/ui/brand/mark.ts. Run after changing it: pnpm icons:render. The files are committed; this is not part of the build.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { ImageResponse } from 'next/og.js'
import sharp from 'sharp'
import {
  LAUNCH_SCREENS,
  LAUNCH_THEMES,
  launchImage,
} from '../src/ui/brand/launch.ts'
import { markSvg } from '../src/ui/brand/mark.ts'
import {
  OPENING_BG,
  OPENING_MARK,
  openingPage,
} from '../src/ui/brand/opening.ts'

const BG = OPENING_BG.light
const BG_DARK = OPENING_BG.dark
const LINE = '#e3d9cc'

function placed(size: number, scale: number, theme: 'light' | 'dark') {
  const inner = size * scale
  const offset = (size - inner) / 2
  return `<svg x="${offset}" y="${offset}" width="${inner}" height="${inner}" viewBox="0 0 100 100">${markSvg(theme)}</svg>`
}

// Full-bleed dark tile for phones, in light mode too: a web app has no documented way to give a
// second icon for dark (MON-94). Without rounded corners: the phone applies its own mask. At this
// size the letters and the spot stay inside the maskable safe zone, a centred circle of 80 %.
const fullBleed = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120"><rect width="120" height="120" fill="${BG_DARK}"/>${placed(120, 0.92, 'dark')}</svg>`

// Rounded tile with a line for browser tabs. The mark is larger, to be read at 16 px.
const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="512" height="512"><title>moneyverse</title><rect x="1" y="1" width="118" height="118" rx="29" fill="${BG}" stroke="${LINE}" stroke-width="2"/>${placed(120, 1.1, 'light')}</svg>\n`

const mark = (theme: 'light' | 'dark') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="512" height="512"><title>moneyverse</title>${markSvg(theme)}</svg>\n`

const svgs = {
  'src/app/icon.svg': tile,
  'docs/design/brand/logo/mark.svg': mark('light'),
  'docs/design/brand/logo/mark-dark.svg': mark('dark'),
  'docs/design/brand/logo/app-icon.svg': `${fullBleed}\n`,
}
await mkdir(new URL('../docs/design/brand/logo/', import.meta.url), {
  recursive: true,
})
for (const [file, svg] of Object.entries(svgs)) {
  await writeFile(new URL(`../${file}`, import.meta.url), svg)
  console.log(file)
}

const icons = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'maskable-512.png', size: 512 },
]

async function renderPng(svg: string, size: number): Promise<Buffer> {
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  const image = new ImageResponse(
    createElement('img', { src, width: size, height: size }),
    { width: size, height: size },
  )
  return Buffer.from(await image.arrayBuffer())
}

for (const { file, size } of icons) {
  await writeFile(
    new URL(`../public/icons/${file}`, import.meta.url),
    await renderPng(fullBleed, size),
  )
  console.log(`public/icons/${file}`)
}

// Launch images: the mark alone in the middle, on the background the app opens with, so the first
// page takes over without a flash. public/opening.html has it in the same place, moving.
const launchDir = new URL('../public/icons/launch/', import.meta.url)
await rm(launchDir, { recursive: true, force: true })
await mkdir(launchDir, { recursive: true })
for (const screen of LAUNCH_SCREENS)
  for (const theme of LAUNCH_THEMES) {
    const { width, height, file } = launchImage(screen, theme)
    const size = OPENING_MARK * screen.scale
    await sharp({
      create: {
        width,
        height,
        channels: 3,
        background: theme === 'light' ? BG : BG_DARK,
      },
    })
      .composite([{ input: await renderPng(mark(theme), size) }])
      .png({ palette: true, compressionLevel: 9 })
      .toFile(
        fileURLToPath(new URL(`../public/icons/${file}`, import.meta.url)),
      )
    console.log(`public/icons/${file}`)
  }

await writeFile(
  new URL('../public/opening.html', import.meta.url),
  openingPage(),
)
console.log('public/opening.html')

// Next links app/apple-icon.png itself; setting metadata.icons would hide the file icons.
await writeFile(
  new URL('../src/app/apple-icon.png', import.meta.url),
  await renderPng(fullBleed, 180),
)
console.log('src/app/apple-icon.png')

// favicon.ico: the rounded tile of src/app/icon.svg at 16, 32 and 48 px, stored as PNGs
// inside the ICO container, which every current browser reads.
const sizes = [16, 32, 48]
const pngs = await Promise.all(sizes.map((size) => renderPng(tile, size)))
const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0) // reserved
header.writeUInt16LE(1, 2) // type: icon
header.writeUInt16LE(sizes.length, 4)
let offset = 6 + 16 * sizes.length
const entries = sizes.map((size, i) => {
  const entry = Buffer.alloc(16)
  entry.writeUInt8(size, 0) // width
  entry.writeUInt8(size, 1) // height
  entry.writeUInt8(0, 2) // no palette
  entry.writeUInt8(0, 3) // reserved
  entry.writeUInt16LE(1, 4) // colour planes
  entry.writeUInt16LE(32, 6) // bits per pixel
  entry.writeUInt32LE(pngs[i].length, 8)
  entry.writeUInt32LE(offset, 12)
  offset += pngs[i].length
  return entry
})
await writeFile(
  new URL('../src/app/favicon.ico', import.meta.url),
  Buffer.concat([header, ...entries, ...pngs]),
)
console.log('src/app/favicon.ico')
