import { describe, expect, it } from 'vitest'
import { newNonce, pageCsp } from './csp.ts'

const directive = (csp: string, name: string) =>
  csp
    .split('; ')
    .find((d) => d.startsWith(`${name} `))
    ?.slice(name.length + 1)

describe('pageCsp', () => {
  it('runs only scripts with the nonce, and no inline ones or eval', () => {
    expect(directive(pageCsp('abc'), 'script-src')).toBe(
      "'self' 'nonce-abc' 'strict-dynamic'",
    )
    expect(directive(pageCsp('abc'), 'style-src')).toBe("'self' 'nonce-abc'")
  })

  it('allows eval in development only, where React needs it', () => {
    expect(pageCsp('abc', true)).toContain("'unsafe-eval'")
    expect(pageCsp('abc')).not.toContain('eval')
  })

  it('keeps what every answer has', () => {
    expect(pageCsp('abc')).toContain("frame-ancestors 'none'")
    expect(pageCsp('abc')).toContain("object-src 'none'")
  })
})

it('makes a new nonce each time, in characters a policy can hold', () => {
  const nonces = Array.from({ length: 50 }, newNonce)
  expect(new Set(nonces).size).toBe(50)
  for (const nonce of nonces) expect(nonce).toMatch(/^[\w+/]{40,}={0,2}$/)
})
