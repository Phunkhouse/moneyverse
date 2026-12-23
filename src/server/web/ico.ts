// ICO files, which `sharp` does not read (ADR 0013). They hold pictures of several sizes, each a PNG
// or, in older files, a bitmap (BMP) without its file header. Everything a file says about itself is
// checked against its length: it comes from any website.
import sharp from 'sharp'

const MAX_PICTURES = 32
/** The most an ICO's own list can say, so a bitmap here is never larger. */
const MAX_SIDE = 256

/** The largest picture inside an ICO file, as a PNG; null for any other file, or when none can be read. */
export async function pictureInIco(file: Buffer): Promise<Buffer | null> {
  if (file.length < 6 || file.readUInt32LE(0) !== 0x00010000) return null
  const found: { width: number; bits: number; png: () => Promise<Buffer> }[] =
    []
  const count = Math.min(file.readUInt16LE(4), MAX_PICTURES)
  for (let i = 0; i < count && 6 + (i + 1) * 16 <= file.length; i++) {
    const length = file.readUInt32LE(6 + i * 16 + 8)
    const start = file.readUInt32LE(6 + i * 16 + 12)
    const part = file.subarray(start, start + length)
    if (part.length > 24 && part.toString('latin1', 0, 4) === '\x89PNG') {
      const width = part.readUInt32BE(16)
      found.push({ width, bits: 32, png: async () => part })
      continue
    }
    const bitmap = readBitmap(part)
    if (bitmap)
      found.push({
        ...bitmap,
        png: () =>
          sharp(bitmap.rgba, {
            raw: { width: bitmap.width, height: bitmap.height, channels: 4 },
          })
            .png()
            .toBuffer(),
      })
  }
  // Of two the same size, the one with more colours.
  const [best] = found.sort((a, b) => b.width - a.width || b.bits - a.bits)
  return best ? best.png() : null
}

/** An uncompressed bitmap as an ICO holds it: header, palette, colours, then one bit a pixel that
 * says what is transparent. Rows go from the bottom up, each filled to four bytes. */
function readBitmap(part: Buffer) {
  if (part.length < 40) return null
  const header = part.readUInt32LE(0)
  const width = part.readInt32LE(4)
  // Counts the colours and the transparency, one above the other.
  const height = part.readInt32LE(8) / 2
  const bits = part.readUInt16LE(14)
  const compression = part.readUInt32LE(16)
  if (
    header < 40 ||
    !(width >= 1 && width <= MAX_SIDE) ||
    !(Number.isInteger(height) && height >= 1 && height <= MAX_SIDE) ||
    ![1, 4, 8, 24, 32].includes(bits) ||
    compression !== 0
  )
    return null
  const colours = bits <= 8 ? part.readUInt32LE(32) || 2 ** bits : 0
  if (colours > 256) return null
  const pixels = header + colours * 4
  const row = Math.ceil((width * bits) / 32) * 4
  const mask = pixels + row * height
  const maskRow = Math.ceil(width / 32) * 4
  if (mask > part.length) return null
  // Some files leave the transparency out.
  const hasMask = mask + maskRow * height <= part.length

  const rgba = Buffer.alloc(width * height * 4)
  let hasAlpha = false
  for (let y = 0; y < height; y++) {
    const fromBottom = height - 1 - y
    for (let x = 0; x < width; x++) {
      const start = pixels + row * fromBottom
      let colour = start + (x * bits) / 8
      if (bits <= 8) {
        const byte = part[start + Math.floor((x * bits) / 8)]
        const index = (byte >> (8 - bits - ((x * bits) % 8))) & (2 ** bits - 1)
        if (index >= colours) return null
        colour = header + index * 4
      }
      const to = (y * width + x) * 4
      rgba[to] = part[colour + 2]
      rgba[to + 1] = part[colour + 1]
      rgba[to + 2] = part[colour]
      if (bits === 32) {
        rgba[to + 3] = part[colour + 3]
        hasAlpha ||= rgba[to + 3] !== 0
      }
    }
  }
  // With 32 bits the transparency is in the colours, unless a file left it empty there.
  if (!hasAlpha)
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const byte = mask + maskRow * (height - 1 - y) + (x >> 3)
        const clear = hasMask && (part[byte] >> (7 - (x & 7))) & 1
        rgba[(y * width + x) * 4 + 3] = clear ? 0 : 255
      }
  return { width, height, bits, rgba }
}
