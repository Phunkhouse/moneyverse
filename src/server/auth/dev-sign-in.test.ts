import { describe, expect, it } from 'vitest'
import { devSignInAllowed, isOwnFormPost } from './dev-sign-in.ts'

const local = {
  NODE_ENV: 'development',
  DEV_SIGN_IN: '1',
  DATABASE_URL: 'file:.data/dev.db',
}

describe('devSignInAllowed', () => {
  it('allows a development server on this machine', () => {
    expect(devSignInAllowed(local, 'localhost:3000')).toBe(true)
    expect(devSignInAllowed(local, '127.0.0.1:3001')).toBe(true)
  })

  it('refuses when any one condition is missing', () => {
    const refused: [Record<string, string | undefined>, string | null][] = [
      [{ ...local, NODE_ENV: 'production' }, 'localhost:3000'],
      [{ ...local, DEV_SIGN_IN: undefined }, 'localhost:3000'],
      [{ ...local, DATABASE_URL: 'libsql://x.turso.io' }, 'localhost:3000'],
      [{ ...local, DATABASE_URL: undefined }, 'localhost:3000'],
      [local, 'money.example.test'],
      [local, 'localhost.example.test'],
      [local, '192.168.1.20:3000'],
      [local, null],
    ]
    for (const [env, host] of refused)
      expect(devSignInAllowed(env, host), JSON.stringify([env, host])).toBe(
        false,
      )
  })
})

describe('isOwnFormPost', () => {
  const from = (site?: string) =>
    isOwnFormPost(new Headers(site ? { 'sec-fetch-site': site } : {}))

  it('accepts the page itself and tools that are not browsers', () => {
    expect(from('same-origin')).toBe(true)
    expect(from()).toBe(true)
  })

  it('refuses other websites, also ones on another local port', () => {
    expect(from('cross-site')).toBe(false)
    expect(from('same-site')).toBe(false)
    expect(from('none')).toBe(false)
  })
})
