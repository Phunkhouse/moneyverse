'use server'

import { refresh } from 'next/cache'
import {
  createCategory,
  createTransaction,
  deleteTransaction,
  findAccount,
  getTransaction,
  listDeletedAccounts,
  updateTransaction,
  type TransactionInput,
  listCategories,
} from '@/server/money/ledger.ts'
import type { ColorName, IconName } from '@/server/money/types.ts'
import { toInput } from '@/server/money/usage.ts'

import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import type { QuickAddData } from '@/app/_lib/money.ts'
import { formError } from '@/app/_lib/forms.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { toLedgerInput } from '@/app/_lib/entry-input.ts'
import type { EntryPayload } from '@/app/_outbox/entry.ts'

/** How to reverse the last change (AC-3). Applied by undoAction, validated again on the server. */
export type UndoOp =
  | { type: 'delete'; id: string }
  | { type: 'restore'; id: string; input: TransactionInput }
  | { type: 'recreate'; id: string; input: TransactionInput }

export type SaveResult =
  | {
      status: 'ok'
      /** The saved amount, formatted; the sheet adds the category or note it shows. */
      amount: string
      /** Left out when there is no way back: a transfer with a deleted account (ADR 0018). */
      undo?: UndoOp
    }
  | { status: 'error'; message: string }

/**
 * Shows the screen's new state after the device's queue recorded entries. An action and not
 * `router.refresh()`, whose request turns into a full page load when it is cut off: on a weak
 * signal that would replace the app with the browser's error page.
 */
export async function refreshAction(): Promise<void> {
  await requireUser()
  refresh()
}

/** Changes a saved entry. A new one goes through the device's queue (src/app/_outbox). */
export async function updateTransactionAction(
  id: string,
  payload: EntryPayload,
): Promise<SaveResult> {
  const user = await requireUser()
  const { formatMoney, t } = await actionWords()

  const db = getDb()
  try {
    const input = await toLedgerInput(user.id, payload)
    const account = await findAccount(db, user.id, input.accountId)
    // Read, then update, without a lock: two edits at the same moment could leave Undo with
    // the older version. Acceptable for one user in the MVP; revisit with shared ledgers (R-20).
    const previous = await getTransaction(db, user.id, id)
    await updateTransaction(db, user.id, id, input)
    refresh()
    return {
      status: 'ok',
      amount: formatMoney(input.amountMinor, account.currency),
      undo: { type: 'restore', id: previous.id, input: toInput(previous) },
    }
  } catch (error) {
    const state = await formError(error)
    return {
      status: 'error',
      message: state.status === 'error' ? state.message : t.forms.failed,
    }
  }
}

export async function deleteTransactionAction(id: string): Promise<SaveResult> {
  const user = await requireUser()
  const { formatMoney, t } = await actionWords()

  try {
    const db = getDb()
    // Read first: what is left of a deleted account can go with its last transfer.
    const gone = await listDeletedAccounts(db, user.id)
    const deleted = await deleteTransaction(db, user.id, id)
    refresh()
    const { currency } =
      gone.find((a) => a.id === deleted.accountId) ??
      (await findAccount(db, user.id, deleted.accountId))
    const locked = gone.some(
      (a) => a.id === deleted.accountId || a.id === deleted.toAccountId,
    )
    return {
      status: 'ok',
      amount: formatMoney(deleted.amountMinor, currency),
      undo: locked
        ? undefined
        : { type: 'recreate', id: deleted.id, input: toInput(deleted) },
    }
  } catch (error) {
    const state = await formError(error)
    return {
      status: 'error',
      message: state.status === 'error' ? state.message : t.forms.failed,
    }
  }
}

/** Reverses a save, edit or delete. Everything goes through the same ledger checks again. */
export async function undoAction(
  op: UndoOp,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  const { t } = await actionWords()

  const db = getDb()
  try {
    if (op.type === 'delete') await deleteTransaction(db, user.id, op.id)
    else if (op.type === 'restore')
      await updateTransaction(db, user.id, op.id, op.input)
    else await createTransaction(db, user.id, op.id, op.input)
    refresh()
    return { status: 'ok' }
  } catch (error) {
    const state = await formError(error)
    return {
      status: 'error',
      message: state.status === 'error' ? state.message : t.forms.failed,
    }
  }
}

/** Creates a category during entry without leaving it (AC-4). */
export async function createCategoryInlineAction(
  kind: 'expense' | 'income',
  name: string,
  icon: IconName,
  color: ColorName | null,
  parentId: string | null,
): Promise<
  | {
      status: 'ok'
      category: QuickAddData['categories'][number]
    }
  | { status: 'error'; message: string }
> {
  const user = await requireUser()
  const { t } = await actionWords()

  try {
    const created = await createCategory(getDb(), user.id, {
      kind,
      name,
      icon,
      color,
      parentId,
    })
    // With its main category's colour, when it takes that.
    const listed = (await listCategories(getDb(), user.id)).find(
      (c) => c.id === created.id,
    )!
    refresh()
    return {
      status: 'ok',
      category: {
        id: created.id,
        kind: created.kind,
        name: created.name,
        icon: created.icon,
        color: listed.color,
        parentId: created.parentId,
      },
    }
  } catch (error) {
    const state = await formError(error, t.categories.duplicate)
    return {
      status: 'error',
      message: state.status === 'error' ? state.message : t.forms.failed,
    }
  }
}
