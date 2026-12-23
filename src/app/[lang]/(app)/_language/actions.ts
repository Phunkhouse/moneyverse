'use server'

import { cookies } from 'next/headers'
import { settingsOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { DEFAULT_LANGUAGE, LANGUAGE_COOKIE } from '@/server/language.ts'

const YEAR = 365 * 24 * 60 * 60

/** Lets this device remember the account's language, also signed out and offline (ADR 0016). */
export async function rememberLanguageAction() {
  const user = await requireUser()
  const { language } = await settingsOf(user.id)
  // Readable by scripts and kept after signing out: it holds the language and nothing else.
  ;(await cookies()).set(LANGUAGE_COOKIE, language ?? DEFAULT_LANGUAGE, {
    maxAge: YEAR,
    path: '/',
    sameSite: 'lax',
  })
}
