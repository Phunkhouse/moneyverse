import { connection } from 'next/server'
import {
  receiveTransaction,
  withdrawTransaction,
} from '@/server/money/ledger.ts'
import { MoneyError } from '@/server/money/types.ts'
import { actionWords } from '../../_lib/action-words.ts'
import { getAuth } from '../../_lib/auth.ts'
import { getDb } from '../../_lib/db.ts'
import { toLedgerInput } from '../../_lib/entry-input.ts'
import { readEntryMessage } from '../../_lib/entry-message.ts'
import type { EntryAnswer } from '../../_outbox/entry.ts'

// Far above two texts of 500 characters.
const MAX_LENGTH = 10_000

/**
 * Records one new entry from a device's queue (R-5, ADR 0012). A route and not a server action,
 * because a queue may be sent by an older version of the app, whose action ids are gone.
 * 401: sign in first. 403: another user's entry. 422: refused, with the reason in the device's language.
 * Anything else means "try again later".
 */
export async function POST(request: Request) {
  await connection()
  const session = await getAuth().api.getSession({ headers: request.headers })
  if (!session) return new Response('Unauthorized', { status: 401 })
  // Only this app's own scripts can send JSON here: a form on another site cannot.
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return new Response('Unsupported media type', { status: 415 })
  const text = await request.text()
  if (text.length > MAX_LENGTH)
    return new Response('Too large', { status: 413 })

  const userId = session.user.id
  try {
    const message = readEntryMessage(text)
    if (message.userId !== userId)
      return new Response('Another user', { status: 403 })
    if (message.action === 'withdraw')
      await withdrawTransaction(getDb(), userId, message.id)
    else
      await receiveTransaction(
        getDb(),
        userId,
        message.id,
        await toLedgerInput(userId, message.payload),
        { revised: message.revised },
      )
    return answer({ status: 'ok' }, 200)
  } catch (error) {
    // Logged without the entry. Only a refusal by the rules is final.
    if (error instanceof MoneyError) {
      const { t } = await actionWords()
      return answer({ status: 'refused', message: t.outbox.refused }, 422)
    }
    console.error(
      'Entry failed:',
      error instanceof Error ? error.message : error,
    )
    return new Response('Failed', { status: 500 })
  }
}

const answer = (body: EntryAnswer, status: number) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
