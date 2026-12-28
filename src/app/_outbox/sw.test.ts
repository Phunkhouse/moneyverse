import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// How public/sw.js takes over (MON-77) and what it answers while the app opens; e2e/offline-open.spec.ts
// covers both in real browsers, where a storage that hangs cannot be made.
type Handler = (event: { waitUntil: (work: Promise<unknown>) => void }) => void

const never = () => new Promise<never>(() => {})
let handlers: Record<string, Handler>
let deleted: string[]
let skipWaiting: ReturnType<typeof vi.fn>

async function load(storage: object = {}, claim = async () => {}) {
  handlers = {}
  deleted = []
  skipWaiting = vi.fn()
  runInNewContext(await readFile('public/sw.js', 'utf8'), {
    URL,
    Response,
    setTimeout,
    fetch: async () => new Response('<html></html>'),
    caches: {
      open: async () => ({ put: async () => {} }),
      keys: async () => [
        'moneyverse-offline-old-en',
        'moneyverse-offline-new-en',
        'something-else',
      ],
      delete: async (name: string) => deleted.push(name),
      ...storage,
    },
    self: {
      location: { href: 'https://money.example.test/sw.js?v=new&lang=en' },
      clients: { claim },
      skipWaiting,
      addEventListener: (type: string, handler: Handler) => {
        handlers[type] = handler
      },
    },
  })
}

/** Whether the browser may go on, after the worker had this long. */
async function done(type: string, ms: number) {
  let over = false
  handlers[type]({
    waitUntil: (work) => void work.then(() => (over = true)),
  })
  await vi.advanceTimersByTimeAsync(ms)
  return over
}

describe('the service worker taking over', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  it('removes what older versions stored, and nothing else', async () => {
    await load()
    expect(await done('activate', 0)).toBe(true)
    expect(deleted).toEqual(['moneyverse-offline-old-en'])
  })

  it.each([
    ['listing', { keys: never }, undefined],
    ['deleting', { delete: never }, undefined],
    ['claiming', {}, never],
  ])('lets pages load when %s hangs', async (_, storage, claim) => {
    await load(storage, claim)
    expect(await done('activate', 1_000)).toBe(true)
  })

  it('does not push out the version in use', async () => {
    await load()
    expect(await done('install', 0)).toBe(true)
    expect(skipWaiting).not.toHaveBeenCalled()
  })
})

describe('the service worker opening the app', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  const address = 'https://money.example.test/accounts?a=1'
  let asked: number

  /** The server answers after `ms`; `windows` are the app's open ones. */
  async function worker(ms: number, windows: object[] = [], storage = {}) {
    asked = 0
    handlers = {}
    runInNewContext(await readFile('public/sw.js', 'utf8'), {
      URL,
      Response,
      setTimeout,
      fetch: async () => {
        asked++
        await new Promise((resolve) => setTimeout(resolve, ms))
        return new Response('page')
      },
      caches: {
        open: async () => ({ match: async () => new Response('opening') }),
        ...storage,
      },
      self: {
        location: {
          href: 'https://money.example.test/sw.js?v=new&lang=en',
          origin: 'https://money.example.test',
        },
        clients: { matchAll: async () => windows },
        addEventListener: (type: string, handler: Handler) => {
          handlers[type] = handler
        },
      },
    })
  }

  /** Asks for the page and returns what is shown within `ms`, if anything. */
  async function open(ms: number) {
    let shown: string | undefined
    handlers.fetch({
      request: { method: 'GET', mode: 'navigate', url: address },
      waitUntil: () => {},
      respondWith: (answer: Promise<Response>) =>
        void answer
          .then((response) => response.text())
          .then((text) => (shown = text)),
    } as never)
    await vi.advanceTimersByTimeAsync(ms)
    return shown
  }

  it('shows a quick answer alone', async () => {
    await worker(400)
    expect(await open(400)).toBe('page')
  })

  it('shows the logo while the server is slow, and asks it only once', async () => {
    await worker(3_000)
    expect(await open(499)).toBeUndefined()
    await worker(3_000)
    expect(await open(500)).toBe('opening')
    expect(asked).toBe(1)
  })

  it('gives the awaited page once and then lets go of it', async () => {
    await worker(3_000)
    await open(500)
    expect(await open(2_500)).toBe('page')
    expect(asked).toBe(1)
    await open(0)
    expect(asked).toBe(2)

    // Closed while the logo was in view: nobody asks for the page.
    await worker(3_000)
    await open(500)
    await vi.advanceTimersByTimeAsync(7_500)
    await open(0)
    expect(asked).toBe(2)
  })

  it('tells the logo when the page has come', async () => {
    await worker(3_000)
    await open(500)
    let come = false
    handlers.fetch({
      request: {
        method: 'GET',
        mode: 'cors',
        url: `https://money.example.test/opening.html?for=${encodeURIComponent('/accounts?a=1')}`,
      },
      respondWith: (answer: Promise<Response>) =>
        void answer.then(() => (come = true)),
    } as never)
    await vi.advanceTimersByTimeAsync(2_499)
    expect(come).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(come).toBe(true)
    expect(await open(0)).toBe('page')
    expect(asked).toBe(1)
  })

  it('leaves an open window as it is until the next page comes', async () => {
    await worker(3_000, [{}])
    expect(await open(2_999)).toBeUndefined()
    await worker(3_000, [{}])
    expect(await open(3_000)).toBe('page')
  })

  it('shows the page when the storage hangs', async () => {
    await worker(3_000, [], { open: never })
    expect(await open(3_000)).toBe('page')
  })
})
