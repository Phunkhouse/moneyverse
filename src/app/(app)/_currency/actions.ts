'use server'

import { refresh } from 'next/cache'
import { setDisplayCurrency } from '@/server/money/ledger.ts'
import type { Currency } from '@/server/money/types.ts'
import { cs } from '@/ui/messages.ts'
import { getDb } from '../../_lib/db.ts'
import { formError } from '../../_lib/forms.ts'
import { requireUser } from '../../_lib/session.ts'

/** Saves what totals are shown in (R-23); the currency is checked in the ledger. */
export async function setDisplayCurrencyAction(
  currency: Currency,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  try {
    await setDisplayCurrency(getDb(), user.id, currency)
    refresh()
    return { status: 'ok' }
  } catch (error) {
    const state = formError(error)
    return {
      status: 'error',
      message: state.status === 'error' ? state.message : cs.forms.failed,
    }
  }
}
