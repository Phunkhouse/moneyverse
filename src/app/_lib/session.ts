import 'server-only'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { cache } from 'react'
import { getAuth } from './auth.ts'

export type CurrentUser = { id: string; name: string; email: string }

/** The signed-in user. Every rule of `requireSession` holds. */
export async function requireUser(): Promise<CurrentUser> {
  return (await requireSession()).user
}

/**
 * The signed-in user and the session asking, checked against the database once in every render,
 * however many parts of the page ask, and on every call in a server action. Every page and server
 * action that touches a user's data starts here or in `requireUser`; the proxy's cookie check is only
 * a redirect shortcut.
 * Call it inside a <Suspense> boundary (Cache Components).
 */
export const requireSession = cache(
  async (): Promise<{
    user: CurrentUser
    sessionId: string
  }> => {
    // Prerendering stops here and never reaches the auth instance, which needs runtime secrets. So
    // does the render Next.js makes after each page for prefetching: it has the request's headers, but
    // cancels the session check, which Better Auth would log as an error on every page.
    await connection()
    const requestHeaders = await headers()
    const session = await getAuth().api.getSession({ headers: requestHeaders })
    if (!session) redirect('/sign-in')
    const { id, name, email } = session.user
    return { user: { id, name, email }, sessionId: session.session.id }
  },
)
