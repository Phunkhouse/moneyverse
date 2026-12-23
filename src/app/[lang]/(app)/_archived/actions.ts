'use server'

import { refresh } from 'next/cache'
import { setIncludeArchived } from '@/server/money/ledger.ts'
import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import { formError } from '@/app/_lib/forms.ts'
import { requireUser } from '@/app/_lib/session.ts'

/** Saves whether net worth and its charts count archived accounts (MON-68). */
export async function setIncludeArchivedAction(
  include: boolean,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  const { t } = await actionWords()

  try {
    await setIncludeArchived(getDb(), user.id, include)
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
