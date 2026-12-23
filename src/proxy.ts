import { getSessionCookie } from 'better-auth/cookies'
import { NextResponse, type NextRequest } from 'next/server'
import {
  isLanguage,
  LANGUAGE_COOKIE,
  LANGUAGE_HEADER,
  languageFor,
} from './server/language.ts'

/** Open to everyone: the sign-in and invite pages, and /offline, which holds no data (ADR 0012). */
const OPEN = /^\/(?:prihlaseni|pozvanka|offline)(?:\/|$)/

/**
 * Two jobs. It sends visitors without a session cookie to the sign-in page: an optimistic check
 * that does not validate the session, which every page and action does through `requireUser()`.
 * And it picks the page's language, a part of the route (src/app/[lang]) that the address never
 * shows (ADR 0016).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (!OPEN.test(pathname) && !getSessionCookie(request))
    return NextResponse.redirect(new URL('/prihlaseni', request.url))
  if (pathname.startsWith('/api/')) return NextResponse.next()
  const url = request.nextUrl.clone()
  url.pathname = `/${languageOf(request)}${pathname === '/' ? '' : pathname}`
  return NextResponse.rewrite(url)
}

function languageOf(request: NextRequest) {
  // The service worker asks for /offline without cookies and names the language itself.
  const named = request.headers.get(LANGUAGE_HEADER)
  if (isLanguage(named)) return named
  return languageFor(
    request.cookies.get(LANGUAGE_COOKIE)?.value,
    request.headers.get('accept-language'),
  )
}

export const config = {
  // Everything except the auth API, Next's own files, the icons, the manifest (browsers fetch
  // those without cookies), and cron routes, which check their own secret (Vercel Cron does not
  // follow redirects). /api/entries answers 401 itself, which tells the device's queue to wait for
  // a sign-in; a redirect would look like a lost connection. /sw.js is the same for everyone.
  // Each exception matches a whole path segment, so `/icons-x` is still covered.
  matcher: [
    '/((?!(?:api/auth|api/cron|api/entries|_next|icon\\.svg|apple-icon\\.png|favicon\\.ico|icons|sw\\.js|manifest\\.webmanifest)(?:/|$)).*)',
  ],
}
