// moneyverse's service worker (ADR 0012), plain JavaScript that the browser runs as it is. Two jobs:
// when a page cannot be loaded, show /offline, where entries can still be made; and when the app is
// opened and the server is slow, show /opening.html, the moving logo, until the page is there. It
// never stores a page or an answer with a user's data; those two are the same for everyone.
// To switch it off, see docs/runbook.md ("Offline page").

// Every build registers its own version, and so does every language (src/app/_outbox/prepare.ts).
const PREFIX = 'moneyverse-offline-'
const SETUP = new URL(self.location.href).searchParams
const LANGUAGE = SETUP.get('lang') ?? ''
const CACHE = PREFIX + (SETUP.get('v') ?? '') + (LANGUAGE && `-${LANGUAGE}`)
const PAGE = '/offline'
const OPENING = '/opening.html'
/** An answer that comes sooner than this is shown at once, without /opening.html before it. */
const QUICK = 500
/** A signal without data can leave a request hanging: then /offline comes after this long. */
const PATIENCE = 10_000
/** How long a page that has come is kept for /opening.html, which asks for it at once. */
const HAND_OVER = 5_000
/** The longest a new version may keep a page waiting while it takes over. */
const TAKE_OVER = 1_000

const after = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// A new version waits until every window of the app is closed. Taking over while one is open would
// catch pages on their way: the browser holds them back until the change is over, or drops them.
self.addEventListener('install', (event) => {
  event.waitUntil(download())
})

// Pages opened now are held back until this ends, so it ends even if the browser's storage hangs.
self.addEventListener('activate', (event) => {
  event.waitUntil(Promise.race([takeOver(), after(TAKE_OVER)]))
})

/** Serves the first page ever opened too, and removes what older versions stored. */
async function takeOver() {
  await self.clients.claim()
  const names = await caches.keys()
  await Promise.all(
    names
      .filter((name) => name.startsWith(PREFIX) && name !== CACHE)
      .map((name) => caches.delete(name)),
  )
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    if (url.pathname === PAGE) event.respondWith(stored(PAGE, request))
    else if (!url.pathname.startsWith('/api/'))
      event.respondWith(opened(event, url.pathname + url.search))
  } else if (url.pathname === OPENING && url.searchParams.has('for')) {
    event.respondWith(arrived(url.searchParams.get('for')))
  } else if (url.pathname.startsWith('/_next/static/')) {
    // Their names change with their content, so a stored one is always right.
    event.respondWith(stored(request, request))
  }
})

async function stored(key, request) {
  const cache = await caches.open(CACHE)
  return (await cache.match(key, { ignoreVary: true })) ?? fetch(request)
}

/** The pages /opening.html stands in for: each is asked of the server once and given once. */
const awaited = new Map()

/**
 * The page, or /opening.html if the app is just being opened and the server is slow. /opening.html
 * loads the same address again once `arrived` answers, and gets the answer to the first request. It
 * counts as a window itself, so it can never be followed by another one.
 */
async function opened(event, address) {
  const before = awaited.get(address)
  awaited.delete(address)
  if (before) return before

  const page = pageOrOffline(event.request)
  const waited = after(QUICK)
  // Whichever comes first, so a page never waits for the browser's storage.
  const opening = await Promise.race([
    page.then(() => null),
    standIn()
      .catch(() => null)
      .then((screen) => waited.then(() => screen)),
  ])
  if (!opening) return page

  awaited.set(address, page)
  // Keeps the worker running until the page has come and been asked for. It is a user's page, so it
  // is let go soon after, should the window have been closed.
  event.waitUntil(
    page
      .then(() => after(HAND_OVER))
      .then(() => awaited.get(address) === page && awaited.delete(address)),
  )
  return opening
}

/** Tells /opening.html that the page it stands in for has come. */
async function arrived(address) {
  await awaited.get(address)
  return new Response(null, { status: 204 })
}

/** /opening.html, unless a window of the app is open: its page stays in view until the next comes. */
async function standIn() {
  const windows = await self.clients.matchAll({
    type: 'window',
    includeUncontrolled: true,
  })
  if (windows.length > 0) return null
  return (await caches.open(CACHE)).match(OPENING)
}

async function pageOrOffline(request) {
  const page = await Promise.race([
    fetch(request).catch(() => null),
    after(PATIENCE),
  ])
  return page ?? Response.redirect(PAGE)
}

/** Stores /offline, every file it uses and /opening.html. If one is missing, the last version stays in use. */
async function download() {
  const cache = await caches.open(CACHE)
  const page = await get(PAGE)
  const files = filesIn(await page.clone().text(), page.url)
  for (const file of files) {
    const response = await get(file)
    if (new URL(file).pathname.endsWith('.css'))
      // A set grows while it is walked: fonts named in the styles come next.
      for (const font of filesIn(await response.clone().text(), file))
        files.add(font)
    await cache.put(file, response)
  }
  await cache.put(OPENING, await get(OPENING))
  await cache.put(PAGE, page)
}

async function get(url) {
  const response = await fetch(url, {
    cache: 'no-cache',
    credentials: 'omit',
    // Without cookies the server cannot know it (LANGUAGE_HEADER in src/server/language.ts).
    headers: LANGUAGE ? { 'x-mv-lang': LANGUAGE } : {},
    redirect: 'error',
  })
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response
}

/** The build's files named in a page (its scripts, styles and fonts) or in `url(…)` of a style. */
function filesIn(text, base) {
  const names = [
    ...[...text.matchAll(/\/_next\/static\/[^"'\\\s)<>]+/g)].map(
      ([name]) => name,
    ),
    ...[...text.matchAll(/url\(["']?([^"')]+)/g)].map(([, name]) => name),
  ]
  return new Set(
    names
      .filter((name) => !/^(data:|#)/.test(name))
      .map((name) => new URL(name, base))
      .filter((url) => url.pathname.startsWith('/_next/static/'))
      .map((url) => url.href),
  )
}
