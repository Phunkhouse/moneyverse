import { connection } from 'next/server'
import { timeInPrague, todayInPrague } from '@/server/money/calendar.ts'
import { confirmAutomatic } from '@/server/money/recurring.ts'
import { exportLedger, exportText } from '@/server/money/transfer-file.ts'
import { getAuth } from '../../_lib/auth.ts'
import { getDb } from '../../_lib/db.ts'

/**
 * Downloads the signed-in user's whole ledger as JSON (R-18, AC-13). The session is checked
 * here, not only by the proxy; only that user's rows are read.
 */
export async function GET(request: Request) {
  await connection()
  const session = await getAuth().api.getSession({ headers: request.headers })
  if (!session) return new Response('Unauthorized', { status: 401 })
  const db = getDb()
  // As on every screen, so the file has the automatic payments whose time has passed.
  await confirmAutomatic(db, session.user.id, {
    today: todayInPrague(),
    time: timeInPrague(),
  })
  const file = await exportLedger(db, session.user.id)
  return new Response(exportText(file), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="moneyverse-${todayInPrague()}.json"`,
      'cache-control': 'no-store',
    },
  })
}
