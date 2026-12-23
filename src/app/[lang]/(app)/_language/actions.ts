'use server'

import { cookies } from 'next/headers'
import { actionWords } from '@/app/_lib/action-words.ts'
import { getDb } from '@/app/_lib/db.ts'
import { formError } from '@/app/_lib/forms.ts'
import { settingsOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_COOKIE,
  type Language,
} from '@/server/language.ts'
import { setLanguage } from '@/server/money/ledger.ts'

const YEAR = 365 * 24 * 60 * 60

/** Readable by scripts and kept after signing out: it holds the language and nothing else. */
async function rememberOnDevice(language: Language) {
  ;(await cookies()).set(LANGUAGE_COOKIE, language, {
    maxAge: YEAR,
    path: '/',
    sameSite: 'lax',
  })
}

/** Lets this device remember the account's language, also signed out and offline (ADR 0016). */
export async function rememberLanguageAction() {
  const user = await requireUser()
  const { language } = await settingsOf(user.id)
  await rememberOnDevice(language ?? DEFAULT_LANGUAGE)
}

/**
 * Saves the language for every device and this one (R-25); the ledger checks it. The open page
 * keeps its old language, so the caller loads it again.
 */
export async function setLanguageAction(
  language: Language,
): Promise<{ status: 'ok' } | { status: 'error'; message: string }> {
  const user = await requireUser()
  const { t } = await actionWords()
  try {
    await setLanguage(getDb(), user.id, language)
  } catch (error) {
    const state = await formError(error)
    return {
      status: 'error',
      message: state.status === 'error' ? state.message : t.forms.failed,
    }
  }
  await rememberOnDevice(language)
  return { status: 'ok' }
}
