'use server'

import { cookies } from 'next/headers'
import { requireUser } from '@/app/_lib/session.ts'
import { HIDDEN, HIDE_COOKIE } from '@/server/language.ts'

const YEAR = 365 * 24 * 60 * 60

/**
 * Hides or shows numbers on this device only (MON-145, ADR 0023). A cookie from the server, because
 * Safari forgets one set by a script after a week, and the numbers would be back. It stays after
 * signing out, and the offline page reads it, so scripts can too.
 */
export async function setNumbersHiddenAction(
  hidden: boolean,
): Promise<{ status: 'ok' }> {
  await requireUser()
  const device = await cookies()
  if (hidden === true)
    device.set(HIDE_COOKIE, HIDDEN, {
      maxAge: YEAR,
      path: '/',
      sameSite: 'lax',
    })
  else device.delete(HIDE_COOKIE)
  return { status: 'ok' }
}
