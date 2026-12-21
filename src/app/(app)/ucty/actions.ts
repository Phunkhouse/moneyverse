'use server'

import { refresh } from 'next/cache'
import { redirect } from 'next/navigation'
import { isDay } from '@/server/money/calendar.ts'
import {
  createAccount,
  findAccount,
  openingFromForm,
  updateAccount,
} from '@/server/money/ledger.ts'
import { parseAmount } from '@/server/money/parse.ts'
import {
  ACCOUNT_COLORS,
  ACCOUNT_ICONS,
  ACCOUNT_TYPES,
  CURRENCIES,
  type AccountLook,
  type AccountType,
} from '@/server/money/types.ts'
import { cs } from '@/ui/messages.ts'
import { getDb } from '../../_lib/db.ts'
import {
  formError,
  text,
  withValues,
  type FormState,
} from '../../_lib/forms.ts'
import { requireUser } from '../../_lib/session.ts'

type AccountFields = Partial<AccountLook> & {
  name: string
  openingBalanceMinor: number
  openedOn: string
}

/** Reads the fields both forms share; a credit card's opening debt is typed as a positive number. */
function readFields(
  formData: FormData,
  type: AccountType,
): AccountFields | FormState {
  const fields: Record<string, string> = {}
  const name = text(formData, 'name').trim()
  if (!name || name.length > 80) fields.name = cs.forms.nameRequired
  let opening = 0
  try {
    opening = parseAmount(text(formData, 'opening')) ?? 0
  } catch {
    fields.opening = cs.forms.amountInvalid
  }
  const openedOn = text(formData, 'openedOn')
  if (!isDay(openedOn)) fields.openedOn = cs.forms.dateInvalid
  if (Object.keys(fields).length > 0) {
    return { status: 'error', message: cs.forms.invalid, fields }
  }
  let openingBalanceMinor: number
  try {
    openingBalanceMinor = openingFromForm(type, opening)
  } catch {
    return {
      status: 'error',
      message: cs.forms.invalid,
      fields: { opening: cs.forms.debtPositive },
    }
  }
  // Anything outside the sets means the default, or no change.
  const icon = ACCOUNT_ICONS.find((known) => known === text(formData, 'icon'))
  const color = ACCOUNT_COLORS.find(
    (known) => known === text(formData, 'color'),
  )
  return { name, openingBalanceMinor, openedOn, icon, color }
}

const isState = (value: AccountFields | FormState): value is FormState =>
  'status' in value

export async function createAccountAction(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  return withValues(await createAccount_(previous, formData), formData)
}

async function createAccount_(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser()
  const type = text(formData, 'type') as AccountType
  const currency = text(formData, 'currency') as (typeof CURRENCIES)[number]
  if (!ACCOUNT_TYPES.includes(type) || !CURRENCIES.includes(currency)) {
    return { status: 'error', message: cs.forms.invalid }
  }
  const fields = readFields(formData, type)
  if (isState(fields)) return fields
  let id: string
  try {
    id = (await createAccount(getDb(), user.id, { ...fields, type, currency }))
      .id
  } catch (error) {
    return formError(error)
  }
  redirect(`/ucty/${id}`)
}

export async function updateAccountAction(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  return withValues(await updateAccount_(previous, formData), formData)
}

async function updateAccount_(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser()
  try {
    // The type comes from the stored account, never from the form: it decides the card's sign.
    const account = await findAccount(getDb(), user.id, text(formData, 'id'))
    const fields = readFields(formData, account.type)
    if (isState(fields)) return fields
    await updateAccount(getDb(), user.id, account.id, fields)
  } catch (error) {
    return formError(error)
  }
  refresh()
  return { status: 'ok' }
}

export async function setAccountArchivedAction(
  accountId: string,
  archived: boolean,
): Promise<FormState> {
  const user = await requireUser()
  try {
    await updateAccount(getDb(), user.id, accountId, { archived })
  } catch (error) {
    return formError(error)
  }
  refresh()
  return { status: 'ok' }
}
