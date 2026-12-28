import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { DEFAULT_LANGUAGE } from './server/language.ts'
import { config, proxy } from './proxy.ts'

const request = (
  cookie?: string,
  path = '/',
  headers: Record<string, string> = {},
) =>
  new NextRequest(`http://localhost:3000${path}`, {
    headers: cookie ? { ...headers, cookie } : headers,
  })

const SESSION = 'better-auth.session_token=abc.def'
/** Where a request is served from, without the address changing. */
const servedFrom = (...args: Parameters<typeof request>) =>
  proxy(request(...args))
    .headers.get('x-middleware-rewrite')
    ?.replace('http://localhost:3000', '')

describe('proxy', () => {
  it('sends visitors without a session cookie to sign-in', () => {
    const response = proxy(request())
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(
      'http://localhost:3000/sign-in',
    )
  })

  it('lets a request with a session cookie through to the page, which validates it', () => {
    const response = proxy(request(SESSION))
    expect(response.headers.get('location')).toBeNull()
  })

  it.each(['/sign-in', '/sign-in/demo', '/invite', '/offline'])(
    'shows %s to everyone',
    (path) =>
      expect(servedFrom(undefined, path)).toBe(`/${DEFAULT_LANGUAGE}${path}`),
  )

  it.each([
    '/accounts',
    '/sign-in-x',
    '/offlineX',
    '/api/other',
    '/cs/accounts',
  ])('does not show %s without a session cookie', (path) =>
    expect(proxy(request(undefined, path)).status).toBe(307),
  )

  it('serves the page in the language the device remembers', () => {
    expect(servedFrom(`${SESSION}; mv-lang=en`, '/accounts?a=1')).toBe(
      '/en/accounts?a=1',
    )
    expect(servedFrom(`${SESSION}; mv-lang=cs`)).toBe('/cs')
    expect(servedFrom(`${SESSION}; mv-lang=en-comma`, '/plan')).toBe(
      '/en-comma/plan',
    )
    expect(servedFrom('mv-lang=en', '/sign-in')).toBe('/en/sign-in')
  })

  it('serves pages with numbers hidden where the device asks for it', () => {
    expect(servedFrom(`${SESSION}; mv-lang=cs; mv-hide=1`, '/plan')).toBe(
      '/cs-hidden/plan',
    )
    expect(servedFrom(`${SESSION}; mv-hide=1`)).toBe('/en-hidden')
    expect(servedFrom(`${SESSION}; mv-hide=0`)).toBe('/en')
  })

  it('serves a device that remembers nothing in its own language, or English', () => {
    const on = (language: string) =>
      servedFrom(undefined, '/invite', { 'accept-language': language })
    expect(on('cs-CZ,cs;q=0.9')).toBe('/cs/invite')
    expect(on('de-DE,cs;q=0.5')).toBe('/en/invite')
  })

  it('ignores a language the app does not have', () => {
    expect(servedFrom(`${SESSION}; mv-lang=../api`, '/accounts')).toBe(
      `/${DEFAULT_LANGUAGE}/accounts`,
    )
  })

  it('believes the service worker, which sends no cookies', () => {
    expect(servedFrom(undefined, '/offline', { 'x-mv-lang': 'en' })).toBe(
      '/en/offline',
    )
  })

  it('leaves API routes where they are', () => {
    expect(servedFrom(SESSION, '/api/website-icon')).toBeUndefined()
  })

  it('gives every page a policy with a nonce of its own, which the page learns too', () => {
    const open = () =>
      proxy(request(SESSION, '/accounts', { 'x-nonce': 'mine' }))
    const [first, second] = [open(), open()].map(({ headers }) => ({
      sent: headers.get('content-security-policy'),
      read: headers.get('x-middleware-request-content-security-policy'),
      nonce: headers.get('x-middleware-request-x-nonce'),
    }))
    expect(first!.sent).toContain(`'nonce-${first!.nonce}'`)
    expect(first!.read).toBe(first!.sent)
    expect(first!.nonce).not.toBe('mine')
    expect(first!.nonce).not.toBe(second!.nonce)
  })

  it('gives an API route the policy without scripts', () => {
    const csp = proxy(request(SESSION, '/api/export')).headers.get(
      'content-security-policy',
    )
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).not.toContain('nonce')
  })
})

describe('proxy matcher', () => {
  // Next compiles the matcher with path-to-regexp; for this pattern that is the same regex
  // anchored at both ends.
  const matches = (path: string) =>
    new RegExp(`^${config.matcher[0]}$`).test(path)

  it.each([
    '/',
    '/accounts',
    '/plan',
    '/dev/kit',
    '/sign-in',
    '/invite',
    '/offline',
    '/api/other',
    '/iconsX',
    '/swxjs',
    '/api/cronx',
    '/api/entriesx',
  ])('runs on %s', (path) => expect(matches(path)).toBe(true))

  it.each([
    '/api/auth/get-session',
    '/api/cron/rates',
    '/api/entries',
    '/_next/static/chunks/app.js',
    '/icon.svg',
    '/apple-icon.png',
    '/favicon.ico',
    '/icons/icon-192.png',
    '/manifest.webmanifest',
    '/sw.js',
    '/opening.html',
  ])('skips %s', (path) => expect(matches(path)).toBe(false))
})
