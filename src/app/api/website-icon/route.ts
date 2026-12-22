import { connection } from 'next/server'
import { countIconTry, websiteIcon } from '@/server/web/website-icon.ts'
import { getAuth } from '../../_lib/auth.ts'
import { getDb } from '../../_lib/db.ts'

/** What the account's form gets back: the picture to show and send with the form. */
export type WebsiteIcon = { image: string; website: string }

/**
 * Loads a website's icon for a preview (R-29, ADR 0013); saving it is the form's own step.
 * 422 is every failure alike, so the answer says nothing about what the server can reach.
 * 429: too many tries this hour.
 */
export async function POST(request: Request) {
  await connection()
  const session = await getAuth().api.getSession({ headers: request.headers })
  if (!session) return new Response('Unauthorized', { status: 401 })
  // Only this app's own scripts can send JSON here: a form on another site cannot.
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return new Response('Unsupported media type', { status: 415 })
  const body = await request.json().catch(() => null)
  const address: unknown = body?.address
  if (typeof address !== 'string' || address.length > 2_048)
    return new Response('Not loaded', { status: 422 })
  if (!(await countIconTry(getDb(), session.user.id)))
    return new Response('Too many tries', { status: 429 })
  const icon = await websiteIcon(address)
  if ('failed' in icon) {
    // The kind only, never the address.
    console.warn('Website icon not loaded:', icon.failed)
    return new Response('Not loaded', { status: 422 })
  }
  const answer: WebsiteIcon = {
    image: `data:image/webp;base64,${icon.data.toString('base64')}`,
    website: icon.website!,
  }
  return Response.json(answer, { headers: { 'cache-control': 'no-store' } })
}
