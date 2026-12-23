import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// How public/sw.js takes over (MON-77); e2e/offline-open.spec.ts covers it in real browsers, where a
// storage that hangs cannot be made.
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
