import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { accountPicture, moneyAccount } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import { createAccount, listAccounts } from './ledger.ts'
import { PICTURE_INPUT_MAX_BYTES } from './limits.ts'
import {
  findPicture,
  PICTURE_MAX_BYTES,
  PICTURE_SIZE,
  preparePicture,
  setPicture,
} from './pictures.ts'

// Invented pictures only (public repository).
const plain = (width = 40, height = 20) =>
  sharp({ create: { width, height, channels: 3, background: '#1f3a5f' } })
const invalid = { code: 'INVALID' }

describe('preparePicture', () => {
  it.each(['png', 'jpeg', 'webp'] as const)(
    'makes a small WebP square of a %s',
    async (format) => {
      const { data } = await preparePicture(
        await plain().toFormat(format).toBuffer(),
      )
      expect(await sharp(data).metadata()).toMatchObject({
        format: 'webp',
        width: PICTURE_SIZE,
        height: PICTURE_SIZE,
        hasAlpha: false,
      })
      expect(data.length).toBeLessThanOrEqual(PICTURE_MAX_BYTES)
    },
  )

  it('drops hidden details such as where a photo was taken', async () => {
    const photo = await plain()
      .withExif({ IFD0: { Copyright: 'tajne-misto' } })
      .jpeg()
      .toBuffer()
    expect(photo.includes('tajne-misto')).toBe(true)
    const { data } = await preparePicture(photo)
    expect(data.includes('tajne-misto')).toBe(false)
    expect((await sharp(data).metadata()).exif).toBeUndefined()
  })

  it('puts a transparent picture on white', async () => {
    const clear = await sharp({
      create: {
        width: 8,
        height: 8,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .png()
      .toBuffer()
    const { data } = await preparePicture(clear)
    expect([...(await sharp(data).raw().toBuffer()).subarray(0, 3)]).toEqual([
      255, 255, 255,
    ])
  })

  it('keeps even a noisy picture within the limit', async () => {
    const noise = await sharp({
      create: {
        width: 300,
        height: 300,
        channels: 3,
        background: '#000',
        noise: { type: 'gaussian', mean: 128, sigma: 80 },
      },
    })
      .png()
      .toBuffer()
    const { data } = await preparePicture(noise)
    expect(data.length).toBeLessThanOrEqual(PICTURE_MAX_BYTES)
  })

  it('refuses what only claims to be a picture, whatever its form', async () => {
    const png = await plain().png().toBuffer()
    const files = {
      empty: Buffer.alloc(0),
      text: Buffer.from('ahoj'),
      html: Buffer.from('<!doctype html><script>alert(1)</script>'),
      svg: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>',
      ),
      gif: await plain().gif().toBuffer(),
      tiff: await plain().tiff().toBuffer(),
      'only a PNG signature': png.subarray(0, 8),
      'cut short': png.subarray(0, png.length - 30),
    }
    for (const [what, bytes] of Object.entries(files))
      await expect(preparePicture(bytes), what).rejects.toMatchObject(invalid)
  })

  it('says when a picture is smaller than asked for', async () => {
    const png = await plain(40, 20).png().toBuffer()
    await expect(preparePicture(png, { minSize: 41 })).rejects.toThrow(
      'too small',
    )
    await expect(preparePicture(png, { minSize: 40 })).resolves.toBeTruthy()
  })

  it('refuses too many bytes and too many pixels', async () => {
    const png = await plain().png().toBuffer()
    await expect(
      preparePicture(
        Buffer.concat([png, Buffer.alloc(PICTURE_INPUT_MAX_BYTES)]),
      ),
    ).rejects.toMatchObject(invalid)
    // A small file that would unpack to 36 million pixels.
    const bomb = await plain(6000, 6000).png().toBuffer()
    expect(bomb.length).toBeLessThan(PICTURE_INPUT_MAX_BYTES)
    await expect(preparePicture(bomb)).rejects.toMatchObject(invalid)
  })
})

describe('an account’s picture', () => {
  let db: Db
  let cleanup: () => Promise<void>
  let me: string
  let other: string
  let account: string

  beforeEach(async () => {
    ;({ db, cleanup } = await createTestDb())
    me = await createTestUser(db, 'Já')
    other = await createTestUser(db, 'Někdo jiný')
    account = (
      await createAccount(db, me, {
        name: 'Makléř',
        type: 'brokerage',
        currency: 'CZK',
        openedOn: '2026-01-01',
      })
    ).id
  })
  afterEach(() => cleanup())

  const picture = async (color = '#1f3a5f') =>
    preparePicture(
      await sharp({
        create: { width: 9, height: 9, channels: 3, background: color },
      })
        .png()
        .toBuffer(),
    )

  it('is stored, replaced and taken away', async () => {
    const [first, second] = [await picture(), await picture('#e8913a')]
    await setPicture(db, me, account, first)
    expect((await listAccounts(db, me))[0].picture).toBe(first.hash)
    await setPicture(db, me, account, second)
    expect((await findPicture(db, me, account))?.data).toEqual(second.data)
    await setPicture(db, me, account, null)
    expect(await findPicture(db, me, account)).toBeNull()
    expect((await listAccounts(db, me))[0].picture).toBeNull()
  })

  it('cannot be read, replaced or taken away by another user', async () => {
    const mine = await picture()
    await setPicture(db, me, account, mine)
    expect(await findPicture(db, other, account)).toBeNull()
    for (const change of [await picture('#e8913a'), null])
      await expect(
        setPicture(db, other, account, change),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect((await findPicture(db, me, account))?.hash).toBe(mine.hash)
  })

  it('goes with its account', async () => {
    await setPicture(db, me, account, await picture())
    await db.delete(moneyAccount)
    expect(await db.select().from(accountPicture)).toEqual([])
  })
})
