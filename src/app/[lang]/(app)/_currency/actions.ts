'use server'

import { refresh } from 'next/cache'
import { setDisplayCurrency } from '@/server/money/ledger.ts'
import type { Currency } from '@/server/money/types.ts'
import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import { formError } from '@/app/_lib/forms.ts'
import { requireUser } from '@/app/_lib/session.ts'

/** Saves what totals are shown in (R-23); the currency is checked in the ledger. */
export async function setDisplayCurrencyAction(
  currency: Currency,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  const { t } = await actionWords()

  try {
    await setDisplayCurrency(getDb(), user.id, currency)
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
