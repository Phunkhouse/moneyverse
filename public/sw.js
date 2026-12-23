// moneyverse's service worker (ADR 0012), plain JavaScript that the browser runs as it is. Its one
// job: when a page cannot be loaded, show /offline, where entries can still be made. It never
// stores a page or an answer with a user's data; /offline and its files are the same for everyone.
// To switch it off, see docs/runbook.md ("Offline page").

// Every build registers its own version, and so does every language (src/app/_outbox/prepare.ts).
const PREFIX = 'moneyverse-offline-'
const SETUP = new URL(self.location.href).searchParams
const LANGUAGE = SETUP.get('lang') ?? ''
const CACHE = PREFIX + (SETUP.get('v') ?? '') + (LANGUAGE && `-${LANGUAGE}`)
const PAGE = '/offline'
/** A signal without data can leave a request hanging: then /offline comes after this long. */
const PATIENCE = 10_000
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
      event.respondWith(pageOrOffline(request))
  } else if (url.pathname.startsWith('/_next/static/')) {
    // Their names change with their content, so a stored one is always right.
    event.respondWith(stored(request, request))
  }
})

async function stored(key, request) {
  const cache = await caches.open(CACHE)
  return (await cache.match(key, { ignoreVary: true })) ?? fetch(request)
}

async function pageOrOffline(request) {
  const page = await Promise.race([
    fetch(request).catch(() => null),
    after(PATIENCE),
  ])
  return page ?? Response.redirect(PAGE)
}

/** Stores /offline and every file it uses. If one is missing, the last version stays in use. */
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
