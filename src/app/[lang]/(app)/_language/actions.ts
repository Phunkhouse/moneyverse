'use server'

import { cookies } from 'next/headers'
import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import { formError } from '@/app/_lib/forms.ts'
import { requireUser } from '@/app/_lib/session.ts'
import {
  LANGUAGE_COOKIE,
  versionFor,
  type Language,
  type NumberFormat,
} from '@/server/language.ts'
import {
  getSettings,
  setLanguage,
  setNumberFormat,
} from '@/server/money/ledger.ts'

const YEAR = 365 * 24 * 60 * 60

type Result = { status: 'ok' } | { status: 'error'; message: string }

/**
 * What the account has now, for this device. Readable by scripts and kept after signing out: it
 * holds the language with its number format and nothing else.
 */
async function rememberOnDevice(userId: string) {
  const { language, numberFormat } = await getSettings(getDb(), userId)
  const version = versionFor(language, numberFormat)
  ;(await cookies()).set(LANGUAGE_COOKIE, version, {
    maxAge: YEAR,
    path: '/',
    sameSite: 'lax',
  })
}

/** Lets this device remember the account's language and number format, also signed out and offline (ADR 0016). */
export async function rememberLanguageAction() {
  const user = await requireUser()
  await rememberOnDevice(user.id)
}

/**
 * Saves the language for every device and this one (R-25); the ledger checks it. The open page
 * keeps its old language, so the caller loads it again.
 */
export async function setLanguageAction(language: Language): Promise<Result> {
  const user = await requireUser()
  return save(user.id, () => setLanguage(getDb(), user.id, language))
}

/** How English writes thousands, saved the same way (MON-112). */
export async function setNumberFormatAction(
  format: NumberFormat,
): Promise<Result> {
  const user = await requireUser()
  return save(user.id, () => setNumberFormat(getDb(), user.id, format))
}

async function save(
  userId: string,
  change: () => Promise<void>,
): Promise<Result> {
  const { t } = await actionWords()
  try {
    await change()
    await rememberOnDevice(userId)
  } catch (error) {
    const state = await formError(error)
    return {
      status: 'error',
      message: state.status === 'error' ? state.message : t.forms.failed,
    }
  }
  return { status: 'ok' }
}
