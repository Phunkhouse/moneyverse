import { connection } from 'next/server'
import { findPicture } from '@/server/money/pictures.ts'
import { getAuth } from '../../../_lib/auth.ts'
import { getDb } from '../../../_lib/db.ts'

/**
 * An account's own picture (R-29, ADR 0013), for its signed-in owner only; for anyone else it is
 * not found. The browser must ask again before it shows a copy it kept.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ account: string }> },
) {
  await connection()
  const session = await getAuth().api.getSession({ headers: request.headers })
  const picture =
    session &&
    (await findPicture(getDb(), session.user.id, (await params).account))
  if (!picture)
    return new Response('Not found', {
      status: 404,
      headers: { 'cache-control': 'no-store' },
    })
  const headers = {
    'cache-control': 'private, no-cache',
    etag: `"${picture.hash}"`,
  }
  if (request.headers.get('if-none-match')?.includes(headers.etag))
    return new Response(null, { status: 304, headers })
  return new Response(new Uint8Array(picture.data), {
    headers: { ...headers, 'content-type': 'image/webp' },
  })
}
