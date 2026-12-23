// Invented ICO files for tests.
import sharp from 'sharp'

export const png = (size: number, background = '#1f3a5f') =>
  sharp({ create: { width: size, height: size, channels: 3, background } })
    .png()
    .toBuffer()

/** An ICO file with these pictures inside. */
export function ico(...pictures: Buffer[]) {
  const head = Buffer.alloc(6 + pictures.length * 16)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(pictures.length, 4)
  let start = head.length
  pictures.forEach((picture, i) => {
    head.writeUInt32LE(picture.length, 6 + i * 16 + 8)
    head.writeUInt32LE(start, 6 + i * 16 + 12)
    start += picture.length
  })
  return Buffer.concat([head, ...pictures])
}

/** A square bitmap as older ICO files hold it: blue, with its top left pixel red and its bottom right
 * one transparent. */
export function bitmap(size: number, bits: number) {
  const [blue, red] = [
    [255, 0, 0, 255],
    [0, 0, 255, 255],
  ]
  const header = Buffer.alloc(40)
  header.writeUInt32LE(40, 0)
  header.writeInt32LE(size, 4)
  header.writeInt32LE(size * 2, 8)
  header.writeUInt16LE(1, 12)
  header.writeUInt16LE(bits, 14)
  const palette = Buffer.alloc(bits <= 8 ? 2 ** bits * 4 : 0)
  if (bits <= 8) palette.set([...blue, ...red])
  const row = Math.ceil((size * bits) / 32) * 4
  const colours = Buffer.alloc(row * size)
  const maskRow = Math.ceil(size / 32) * 4
  const mask = Buffer.alloc(maskRow * size)
  // Rows go from the bottom up.
  const last = row * (size - 1)
  if (bits <= 8) colours[last] = 1 << (8 - bits)
  else {
    const bytes = bits / 8
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        colours.set(blue.slice(0, bytes), y * row + x * bytes)
    colours.set(red.slice(0, bytes), last)
    if (bits === 32) colours[(size - 1) * 4 + 3] = 0
  }
  mask[(size - 1) >> 3] = 0x80 >> ((size - 1) & 7)
  return Buffer.concat([header, palette, colours, mask])
}
