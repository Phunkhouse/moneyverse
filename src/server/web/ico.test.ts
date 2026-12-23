import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { bitmap, ico, png } from '../test/ico.ts'
import { pictureInIco } from './ico.ts'

/** Its pixels as [red, green, blue, alpha], row by row from the top. */
async function pixels(file: Buffer) {
  const raw = await sharp((await pictureInIco(file))!)
    .ensureAlpha()
    .raw()
    .toBuffer()
  return Array.from({ length: raw.length / 4 }, (_, i) => [
    ...raw.subarray(i * 4, i * 4 + 4),
  ])
}

const RED = [255, 0, 0, 255]
const BLUE = [0, 0, 255, 255]
const CLEAR = 0

describe('pictureInIco', () => {
  it('takes the largest picture, a PNG or a bitmap', async () => {
    const [small, large] = [await png(16), await png(64)]
    expect(await pictureInIco(ico(small, large, Buffer.alloc(900)))).toEqual(
      large,
    )
    expect(await pictureInIco(ico(bitmap(48, 8), large))).toEqual(large)
    const found = await pictureInIco(ico(small, bitmap(48, 8), bitmap(32, 8)))
    expect(await sharp(found!).metadata()).toMatchObject({
      format: 'png',
      width: 48,
      height: 48,
    })
  })

  // Top row red, blue; bottom row blue, transparent.
  it.each([1, 4, 8, 24, 32])(
    'reads a bitmap of %i bits the right way up, with its transparency',
    async (bits) => {
      const [a, b, c, d] = await pixels(ico(bitmap(2, bits)))
      expect([a, b, c]).toEqual([RED, BLUE, BLUE])
      expect(d[3]).toBe(CLEAR)
    },
  )

  it('reads 32 bits with the transparency only in the mask, and a missing mask', async () => {
    const noAlpha = bitmap(2, 32)
    for (const pixel of [0, 1, 2, 3]) noAlpha[40 + pixel * 4 + 3] = 0
    expect((await pixels(ico(noAlpha))).map((p) => p[3])).toEqual([
      255, 255, 255, 0,
    ])
    const noMask = bitmap(2, 24)
    const all = await pixels(ico(noMask.subarray(0, noMask.length - 8)))
    expect(all.map((p) => p[3])).toEqual([255, 255, 255, 255])
  })

  it('finds nothing in other or broken files', async () => {
    const small = await png(16)
    const change = (write: (part: Buffer) => void) => {
      const part = bitmap(16, 8)
      write(part)
      return ico(part)
    }
    const lying = ico(small)
    lying.writeUInt32LE(0xfffffff0, 18)
    for (const file of [
      small,
      Buffer.alloc(0),
      Buffer.from([0, 0, 1, 0, 255, 255]),
      ico(Buffer.alloc(40)),
      lying,
      ico(bitmap(16, 8).subarray(0, 200)),
      change((part) => part.writeInt32LE(100_000, 4)),
      change((part) => part.writeInt32LE(-16, 4)),
      change((part) => part.writeInt32LE(-32, 8)),
      change((part) => part.writeInt32LE(33, 8)),
      change((part) => part.writeUInt16LE(7, 14)),
      change((part) => part.writeUInt32LE(1, 16)),
      change((part) => part.writeUInt32LE(0xffffffff, 0)),
      change((part) => part.writeUInt32LE(0xffffffff, 32)),
      // A colour the palette does not have.
      change((part) => part.writeUInt32LE(1, 32)),
    ])
      expect(await pictureInIco(file)).toBeNull()
  })
})
