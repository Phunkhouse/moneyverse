'use server'

import { refresh } from 'next/cache'
import { redirect } from 'next/navigation'
import { isDay, todayInPrague } from '@/server/money/calendar.ts'
import { changeAccount } from '@/server/money/change-type.ts'
import { deleteAccount } from '@/server/money/delete-account.ts'
import {
  createAccount,
  findAccount,
  nameKey,
  openingFromForm,
  updateAccount,
} from '@/server/money/ledger.ts'
import {
  findPicture,
  preparePicture,
  setPicture,
  type Picture,
} from '@/server/money/pictures.ts'
import { parseAmount } from '@/server/money/parse.ts'
import {
  COLORS,
  ICONS,
  ACCOUNT_TYPES,
  CURRENCIES,
  MoneyError,
  ownEveryday,
  type AccountLook,
  type AccountType,
} from '@/server/money/types.ts'
import type { Db } from '@/server/db/client.ts'

import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import {
  formError,
  text,
  withValues,
  type FormState,
} from '@/app/_lib/forms.ts'
import { monthStartOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'

type AccountFields = Partial<AccountLook> & {
  name: string
  openingBalanceMinor: number
  openedOn: string
  everyday?: boolean | null
}

/** Reads the fields both forms share; a credit card's opening debt is typed as a positive number. */
async function readFields(
  formData: FormData,
  type: AccountType,
): Promise<AccountFields | FormState> {
  const { t, language } = await actionWords()
  const fields: Record<string, string> = {}
  const name = text(formData, 'name').trim()
  if (!name || name.length > 80) fields.name = t.forms.nameRequired
  let opening = 0
  try {
    opening = parseAmount(text(formData, 'opening'), language) ?? 0
  } catch {
    fields.opening = t.forms.amountInvalid
  }
  const openedOn = text(formData, 'openedOn')
  if (!isDay(openedOn)) fields.openedOn = t.forms.dateInvalid
  if (Object.keys(fields).length > 0) {
    return { status: 'error', message: t.forms.invalid, fields }
  }
  let openingBalanceMinor: number
  try {
    openingBalanceMinor = openingFromForm(type, opening)
  } catch {
    return {
      status: 'error',
      message: t.forms.invalid,
      fields: { opening: t.forms.debtPositive },
    }
  }
  // Anything outside the sets means the default, or no change.
  const icon = ICONS.find((known) => known === text(formData, 'icon'))
  const color = COLORS.find((known) => known === text(formData, 'color'))
  // Left out for an investment, which keeps what it had in case it changes back.
  const everyday = { yes: true, no: false }[text(formData, 'everyday')]
  return {
    name,
    openingBalanceMinor,
    openedOn,
    icon,
    color,
    ...(everyday !== undefined && { everyday: ownEveryday(type, everyday) }),
  }
}

/**
 * The picture the form sends (PicturePicker.tsx): one from the device or a website, a copy of another account's,
 * none, or undefined for no change.
 */
async function readPicture(
  userId: string,
  formData: FormData,
): Promise<Picture | null | undefined | FormState> {
  const value = formData.get('picture')
  if (value === null || value === 'keep') return undefined
  if (value === '') return null
  const [, copied] = /^copy:(.+)$/.exec(String(value)) ?? []
  const [, sent] =
    /^data:image\/(?:png|webp);base64,(.+)$/.exec(String(value)) ?? []
  try {
    const picture = copied
      ? await findPicture(getDb(), userId, copied)
      : await preparePicture(Buffer.from(sent ?? '', 'base64'), {
          website: text(formData, 'pictureWebsite') || null,
        })
    if (picture) return picture
  } catch (error) {
    if (!(error instanceof MoneyError)) throw error
  }
  const { t } = await actionWords()
  return {
    status: 'error',
    message: t.forms.invalid,
    fields: { picture: t.accounts.fields.pictureInvalid },
  }
}

const isState = (
  value: AccountFields | Picture | FormState | null | undefined,
): value is FormState => !!value && 'status' in value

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
    const { t } = await actionWords()
    return { status: 'error', message: t.forms.invalid }
  }
  const fields = await readFields(formData, type)
  if (isState(fields)) return fields
  let id: string
  try {
    const picture = await readPicture(user.id, formData)
    if (isState(picture)) return picture
    id = await getDb().transaction(async (tx) => {
      const db = tx as unknown as Db
      const account = await createAccount(db, user.id, {
        ...fields,
        type,
        currency,
      })
      if (picture) await setPicture(db, user.id, account.id, picture)
      return account.id
    })
  } catch (error) {
    return await formError(error)
  }
  // The new page alone would leave the shell as it was, without this account in quick add (MON-105).
  refresh()
  redirect(`/accounts/${id}`)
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
    const account = await findAccount(getDb(), user.id, text(formData, 'id'))
    // The opening balance is typed in the form of the type chosen there: a card's as a debt.
    const type =
      ACCOUNT_TYPES.find((known) => known === text(formData, 'type')) ??
      account.type
    const fields = await readFields(formData, type)
    if (isState(fields)) return fields
    const picture = await readPicture(user.id, formData)
    if (isState(picture)) return picture
    const monthStart = await monthStartOf(user.id)
    const result = await getDb().transaction(async (tx) => {
      const db = tx as unknown as Db
      const changed = await changeAccount(
        db,
        user.id,
        account.id,
        type,
        fields,
        {
          today: todayInPrague(),
          monthStart,
          confirmed: text(formData, 'confirmed'),
        },
      )
      if (changed.status === 'saved' && picture !== undefined)
        await setPicture(db, user.id, account.id, picture)
      return changed
    })
    if (result.status === 'confirm') return result
    if (result.status === 'recurring') {
      const { t } = await actionWords()
      return {
        status: 'error',
        message: t.accounts.changeType.recurring(result.names),
      }
    }
  } catch (error) {
    return await formError(error)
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
    return await formError(error)
  }
  refresh()
  return { status: 'ok' }
}

/** Deletes an archived account with its history, once its name is typed (ADR 0018). */
export async function deleteAccountAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser()
  const db = getDb()
  const id = text(formData, 'id')
  const typed = text(formData, 'name')
  try {
    const { name } = await findAccount(db, user.id, id)
    if (nameKey(typed.trim()) !== nameKey(name)) {
      const { t } = await actionWords()
      const message = t.accounts.delete.wrongName
      return withValues(
        { status: 'error', message, fields: { name: message } },
        formData,
      )
    }
    await deleteAccount(db, user.id, id, typed)
  } catch (error) {
    return withValues(await formError(error), formData)
  }
  // Quick add forgets the descriptions used only with this account.
  refresh()
  redirect('/accounts')
}
