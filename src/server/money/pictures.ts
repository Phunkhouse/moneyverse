// An account's own picture (R-29, ADR 0013). Whatever comes in, only a new, small image made here is
// kept: never the original, its name or its hidden details.
import { createHash } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import sharp from 'sharp'
import type { Db } from '../db/client.ts'
import { accountPicture } from '../db/schema.ts'
import { findAccount } from './ledger.ts'
import { PICTURE_INPUT_MAX_BYTES } from './limits.ts'
import { MoneyError } from './types.ts'

/** Pixels each way: plenty for a badge of 27 px, on screens with up to three pixels to one. */
export const PICTURE_SIZE = 128
export const PICTURE_MAX_BYTES = 32 * 1024
const MAX_PIXELS = 25_000_000

/** A picture that went through `preparePicture`, the only way to get one to store. */
export type Picture = {
  data: Buffer
  hash: string
  /** The website it came from, if it did. */
  website: string | null
}

const refused = (why: string) => new MoneyError('INVALID', `picture: ${why}`)

/** By content, not by name, and before the decoder sees it: it would also read SVG and others. */
function isKnownFormat(bytes: Uint8Array): boolean {
  const at = (from: number, text: string) =>
    Buffer.from(bytes.subarray(from, from + text.length)).toString('latin1') ===
    text
  return (
    at(0, '\x89PNG\r\n\x1a\n') ||
    at(0, '\xff\xd8\xff') ||
    (at(0, 'RIFF') && at(8, 'WEBP'))
  )
}

/** Decodes a PNG, JPEG or WebP and makes the small square that is kept. */
export async function preparePicture(
  bytes: Uint8Array,
  {
    website = null,
    minSize = 1,
  }: { website?: string | null; minSize?: number } = {},
): Promise<Picture> {
  if (bytes.length === 0) throw refused('empty')
  if (bytes.length > PICTURE_INPUT_MAX_BYTES) throw refused('too large')
  if (!isKnownFormat(bytes)) throw refused('not a PNG, JPEG or WebP')
  if (website !== null && !/^[a-z0-9.-]{1,253}$/.test(website))
    throw refused('website')
  let pixels: Buffer
  try {
    const { width, height } = await sharp(bytes).metadata()
    if (Math.max(width, height) < minSize) throw refused('too small')
    pixels = await sharp(bytes, { limitInputPixels: MAX_PIXELS })
      .timeout({ seconds: 5 })
      .autoOrient()
      .resize(PICTURE_SIZE, PICTURE_SIZE, {
        fit: 'contain',
        background: '#fff',
      })
      .flatten({ background: '#fff' })
      .png()
      .toBuffer()
  } catch (error) {
    if (error instanceof MoneyError) throw error
    throw refused('cannot be read')
  }
  for (const quality of [90, 70, 40]) {
    const data = await sharp(pixels).webp({ quality }).toBuffer()
    if (data.length <= PICTURE_MAX_BYTES)
      return {
        data,
        hash: createHash('sha256')
          .update(data)
          .digest('base64url')
          .slice(0, 22),
        website,
      }
  }
  throw refused('too detailed')
}

/** Gives an account of the user's a picture, or takes it away with null. */
export async function setPicture(
  db: Db,
  userId: string,
  accountId: string,
  picture: Picture | null,
) {
  const { id } = await findAccount(db, userId, accountId)
  if (!picture) {
    await db
      .delete(accountPicture)
      .where(
        and(
          eq(accountPicture.accountId, id),
          eq(accountPicture.userId, userId),
        ),
      )
    return
  }
  const { data, hash, website } = picture
  await db
    .insert(accountPicture)
    .values({ accountId: id, userId, data, hash, website })
    .onConflictDoUpdate({
      target: accountPicture.accountId,
      set: { data, hash, website },
    })
}

/** One of the user's pictures; another user's is not found, like a missing one. */
export async function findPicture(
  db: Db,
  userId: string,
  accountId: string,
): Promise<Picture | null> {
  const [picture] = await db
    .select({
      data: accountPicture.data,
      hash: accountPicture.hash,
      website: accountPicture.website,
    })
    .from(accountPicture)
    .where(
      and(
        eq(accountPicture.accountId, accountId),
        eq(accountPicture.userId, userId),
      ),
    )
  return picture ?? null
}

/** All of the user's pictures, for the export. */
export async function listPictures(db: Db, userId: string) {
  return db
    .select()
    .from(accountPicture)
    .where(eq(accountPicture.userId, userId))
}
