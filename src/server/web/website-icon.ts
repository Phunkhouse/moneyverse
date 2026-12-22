// A website's icon for an account (R-29, ADR 0013): found in its page, loaded once, and kept only as
// the small picture made of it.
import { sql } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import { rateLimit } from '../db/schema.ts'
import { PICTURE_INPUT_MAX_BYTES } from '../money/limits.ts'
import { preparePicture, type Picture } from '../money/pictures.ts'
import {
  fetchPublic,
  publicUrl,
  WebError,
  type Loaded,
  type Network,
  type Refusal,
} from './public-fetch.ts'

const PAGE_MAX_BYTES = 512 * 1024
const TOTAL_MS = 10_000
/** Icons tried from one page, before the two usual addresses. */
const MAX_NAMED = 4
/** Smaller ones would only be a blur. */
const MIN_SIZE = 32

export type IconResult = Picture | { failed: Refusal | 'no-icon' }

/** The typed address, with or without `https://`. */
function typedUrl(address: string): URL {
  const typed = address.trim().replace(/^http:\/\//i, 'https://')
  return publicUrl(
    /^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : `https://${typed}`,
  )
}

export async function websiteIcon(
  address: string,
  network?: Network,
): Promise<IconResult> {
  const signal = AbortSignal.timeout(TOTAL_MS)
  let failed: Refusal | 'no-icon' = 'no-icon'
  let site: URL
  try {
    site = typedUrl(address)
  } catch {
    return { failed: 'address' }
  }
  let page: Loaded | null = null
  try {
    page = await fetchPublic(site, {
      accept: 'text/html',
      maxBytes: PAGE_MAX_BYTES,
      longer: 'cut',
      signal,
      network,
    })
  } catch (error) {
    // A site that refuses its page to servers may still give its icon.
    failed = error instanceof WebError ? error.kind : 'network'
    if (failed !== 'status' && failed !== 'encoding') return { failed }
  }
  const base = page?.url ?? site
  const addresses = [
    ...(page ? iconLinks(page.body.toString('utf8'), base) : []),
    new URL('/apple-touch-icon.png', base).href,
    new URL('/favicon.ico', base).href,
  ]
  for (const href of new Set(addresses)) {
    if (signal.aborted) return { failed: 'network' }
    try {
      const { body } = await fetchPublic(publicUrl(href), {
        accept: 'image/png,image/webp,image/jpeg,image/x-icon',
        maxBytes: PICTURE_INPUT_MAX_BYTES,
        longer: 'refuse',
        signal,
        network,
      })
      return await preparePicture(pngInIco(body) ?? body, {
        website: site.hostname.replace(/^www\./, ''),
        minSize: MIN_SIZE,
      })
    } catch {
      // The next one may do.
    }
  }
  return { failed }
}

/** The icons a page names, the largest first. SVG is left out: it can carry scripts. */
export function iconLinks(html: string, page: URL): string[] {
  const found: { href: string; size: number }[] = []
  // Neither expression can go back over what it has read, whatever the page holds.
  for (const [tag] of html.matchAll(/<link\s[^<>]{0,2000}>/gi)) {
    if (found.length === 50) break
    const attributes = new Map(
      [
        ...tag.matchAll(
          /(?<![\w-])([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g,
        ),
      ].map(([, name, a, b, c]) => [name.toLowerCase(), a ?? b ?? c]),
    )
    const rel = attributes.get('rel')?.toLowerCase().split(/\s+/) ?? []
    const apple = rel.some((r) => r.startsWith('apple-touch-icon'))
    const href = attributes.get('href')?.replaceAll('&amp;', '&')
    if (!href || !(apple || rel.includes('icon'))) continue
    if (
      /svg/i.test(attributes.get('type') ?? '') ||
      /\.svg($|[?#])/i.test(href)
    )
      continue
    const [, width] = /(\d{1,4})x\d/i.exec(attributes.get('sizes') ?? '') ?? []
    try {
      found.push({
        href: publicUrl(href, page).href,
        size: width ? Number(width) : apple ? 180 : MIN_SIZE,
      })
    } catch {
      // Not an address that may be opened.
    }
  }
  return found
    .sort((a, b) => b.size - a.size)
    .slice(0, MAX_NAMED)
    .map(({ href }) => href)
}

/** The largest PNG inside an ICO file; null for any other file, or an ICO of older pictures only. */
export function pngInIco(file: Buffer): Buffer | null {
  if (file.length < 6 || file.readUInt32LE(0) !== 0x00010000) return null
  let largest: Buffer | null = null
  const count = Math.min(file.readUInt16LE(4), 32)
  for (let i = 0; i < count && 6 + (i + 1) * 16 <= file.length; i++) {
    const length = file.readUInt32LE(6 + i * 16 + 8)
    const start = file.readUInt32LE(6 + i * 16 + 12)
    const png = file.subarray(start, start + length)
    if (
      png.subarray(0, 4).toString('latin1') === '\x89PNG' &&
      png.length > (largest?.length ?? 0)
    )
      largest = png
  }
  return largest
}

const TRIES = 20
const WINDOW_MS = 60 * 60 * 1000

/** Counts a try and says whether it is still within the hour's limit. One statement, so tries sent
 * at once are all counted. */
export async function countIconTry(
  db: Db,
  userId: string,
  now = Date.now(),
): Promise<boolean> {
  const over = sql`${rateLimit.lastRequest} <= ${now - WINDOW_MS}`
  const [row] = await db
    .insert(rateLimit)
    // `lastRequest` is when the hour began.
    .values({
      id: crypto.randomUUID(),
      key: `website-icon:${userId}`,
      count: 1,
      lastRequest: now,
    })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${over} then 1 else ${rateLimit.count} + 1 end`,
        lastRequest: sql`case when ${over} then ${now} else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({ count: rateLimit.count })
  return row.count <= TRIES
}
