'use server'

import { refresh } from 'next/cache'
import { getDb } from '@/app/_lib/db.ts'
import { formError, type FormState } from '@/app/_lib/forms.ts'
import { requireUser } from '@/app/_lib/session.ts'
import {
  clearOverviewOrder,
  saveAccountOrder,
  type OrderedList,
} from '@/server/money/account-order.ts'
import { MoneyError } from '@/server/money/types.ts'

/** Saves the order of accounts on Účty or Přehled; null lets Přehled pick them itself again. */
export async function saveOrderAction(
  list: OrderedList,
  ids: string[] | null,
): Promise<FormState> {
  const user = await requireUser()
  try {
    if (list !== 'accounts' && list !== 'overview')
      throw new MoneyError('INVALID', 'list is not known')
    if (ids === null) {
      if (list !== 'overview')
        throw new MoneyError('INVALID', 'Nothing to save')
      await clearOverviewOrder(getDb(), user.id)
    } else {
      if (!Array.isArray(ids) || !ids.every((id) => typeof id === 'string'))
        throw new MoneyError('INVALID', 'ids must be a list of account ids')
      await saveAccountOrder(getDb(), user.id, list, ids)
    }
  } catch (error) {
    return await formError(error)
  }
  refresh()
  return { status: 'ok' }
}
