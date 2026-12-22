import 'server-only'
import { findAccount, type TransactionInput } from '@/server/money/ledger.ts'
import { parseAmount } from '@/server/money/parse.ts'
import { MoneyError } from '@/server/money/types.ts'
import type { EntryPayload } from '../_outbox/entry.ts'
import { getDb } from './db.ts'

function amountOf(text: string | null | undefined): number {
  const minor = parseAmount(text ?? '')
  if (minor === null || minor <= 0)
    throw new MoneyError('INVALID', 'Amount must be positive')
  return minor
}

/** Parses what the sheet typed. Only the user's own accounts are read; the ledger checks the rest. */
export async function toLedgerInput(
  userId: string,
  p: EntryPayload,
): Promise<TransactionInput> {
  const common = {
    date: p.date,
    accountId: p.accountId,
    amountMinor: amountOf(p.amount),
    what: p.what,
    note: p.note,
  }
  if (p.kind === 'transfer') {
    const [from, to] = await Promise.all([
      findAccount(getDb(), userId, p.accountId),
      findAccount(getDb(), userId, p.toAccountId),
    ])
    return {
      ...common,
      kind: 'transfer',
      toAccountId: to.id,
      // Same currency: one amount. Different: the amount that arrived, as typed.
      toAmountMinor:
        from.currency === to.currency ? undefined : amountOf(p.toAmount),
    }
  }
  return { ...common, kind: p.kind, categoryId: p.categoryId ?? '' }
}
