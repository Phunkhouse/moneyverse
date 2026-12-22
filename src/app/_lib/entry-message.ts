import { MoneyError } from '@/server/money/types.ts'
import type { EntryMessage, EntryPayload } from '../_outbox/entry.ts'

const KINDS = ['expense', 'income', 'transfer']
const OPTIONAL = ['categoryId', 'toAccountId', 'toAmount', 'what', 'note']

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Checks the shape of what a device sent, so every later check gets the types it expects. The
 * ledger checks the values: ids, dates, amounts and whose accounts they are.
 */
export function readEntryMessage(text: string): EntryMessage {
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    throw new MoneyError('INVALID', 'Not JSON')
  }
  if (
    !isObject(body) ||
    typeof body.id !== 'string' ||
    typeof body.userId !== 'string'
  )
    throw new MoneyError('INVALID', 'Not an entry message')
  const { id, userId, action, payload } = body
  if (action === 'withdraw') return { id, userId, action }
  if (action !== 'save' || !isPayload(payload))
    throw new MoneyError('INVALID', 'Not an entry message')
  return { id, userId, action, revised: body.revised === true, payload }
}

function isPayload(value: unknown): value is EntryPayload {
  return (
    isObject(value) &&
    KINDS.includes(value.kind as string) &&
    ['date', 'accountId', 'amount'].every(
      (field) => typeof value[field] === 'string',
    ) &&
    OPTIONAL.every(
      (field) => value[field] == null || typeof value[field] === 'string',
    )
  )
}
