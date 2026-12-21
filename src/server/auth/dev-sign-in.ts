// Signing in without a passkey, for the seeded people on a developer's machine and for the
// end-to-end tests' sessions. Never part of the deployed app: see devSignInAllowed().
import { createHmac } from 'node:crypto'
import type { Auth } from './auth.ts'

export const SESSION_COOKIE = 'better-auth.session_token'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/**
 * All of these must hold: a development server, the variable only `pnpm dev` sets, a local
 * database file, and a request to this machine. A deployed app fails every one of them.
 */
export function devSignInAllowed(
  env: Record<string, string | undefined>,
  host: string | null,
): boolean {
  return (
    env.NODE_ENV === 'development' &&
    env.DEV_SIGN_IN === '1' &&
    (env.DATABASE_URL ?? '').trim().startsWith('file:') &&
    LOCAL_HOSTS.has((host ?? '').replace(/:\d+$/, ''))
  )
}

/**
 * Whether a form post comes from the app itself, so another website open in the same browser
 * cannot sign it in. `Origin` cannot tell: the app's no-referrer policy makes browsers send
 * `Origin: null` even from its own form. Tools such as curl send no Sec-Fetch-Site at all.
 */
export function isOwnFormPost(headers: Headers): boolean {
  const site = headers.get('sec-fetch-site')
  return site === null || site === 'same-origin'
}

/** Creates a session and returns the cookie value Better Auth accepts for it. */
export async function signedSessionValue(
  auth: Auth,
  secret: string,
  userId: string,
): Promise<string> {
  const { internalAdapter } = await auth.$context
  const session = await internalAdapter.createSession(userId)
  // Better Auth signs the cookie as `${token}.${base64(HMAC-SHA256(secret, token))}`.
  const signature = createHmac('sha256', secret)
    .update(session.token)
    .digest('base64')
  return encodeURIComponent(`${session.token}.${signature}`)
}
