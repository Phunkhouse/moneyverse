import 'server-only'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { getAuth } from './auth.ts'

export type CurrentUser = { id: string; name: string; email: string }

/**
 * The signed-in user, checked against the database on every call. Every page and server action
 * that touches a user's data starts here; the proxy's cookie check is only a redirect shortcut.
 * Call it inside a <Suspense> boundary (Cache Components).
 */
export async function requireUser(): Promise<CurrentUser> {
  // Prerendering stops here and never reaches the auth instance, which needs runtime secrets. So
  // does the render Next.js makes after each page for prefetching: it has the request's headers, but
  // cancels the session check, which Better Auth would log as an error on every page.
  await connection()
  const requestHeaders = await headers()
  const session = await getAuth().api.getSession({ headers: requestHeaders })
  if (!session) redirect('/sign-in')
  const { id, name, email } = session.user
  return { id, name, email }
}
