'use server'

import { refresh } from 'next/cache'
import { setMonthStart } from '@/server/money/ledger.ts'
import type { MonthStart } from '@/server/money/types.ts'
import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import { formError } from '@/app/_lib/forms.ts'
import { requireUser } from '@/app/_lib/session.ts'

/** Saves the day the user's month starts on (R-31); the day is checked in the ledger. */
export async function setMonthStartAction(
  monthStart: MonthStart,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  const { t } = await actionWords()

  try {
    await setMonthStart(getDb(), user.id, monthStart)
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
