import { getSessionCookie } from 'better-auth/cookies'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * Optimistic check only: sends visitors without a session cookie to the sign-in page. It does not
 * validate the session; every page and action does that through `requireUser()`.
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next()
  return NextResponse.redirect(new URL('/prihlaseni', request.url))
}

export const config = {
  // Everything except the sign-in and invite pages, the auth API, Next's assets, the icons and
  // the manifest (browsers fetch those without cookies), and cron routes, which check their own
  // secret (Vercel Cron does not follow redirects). /api/entries answers 401 itself, which tells
  // the device's queue to wait for a sign-in; a redirect would look like a lost connection.
  // /offline and /sw.js are the same for everyone and hold no data (ADR 0012).
  // Each exception matches a whole path segment, so `/prihlaseni-x` is still covered.
  matcher: [
    '/((?!(?:prihlaseni|pozvanka|api/auth|api/cron|api/entries|_next/static|_next/image|icon\\.svg|apple-icon\\.png|favicon\\.ico|icons|offline|sw\\.js|manifest\\.webmanifest)(?:/|$)).*)',
  ],
}
