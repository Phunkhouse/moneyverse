'use server'

import { refresh } from 'next/cache'
import { getDb } from '@/app/_lib/db.ts'
import { requireSession } from '@/app/_lib/session.ts'
import {
  endOtherSessions,
  endSession,
  removePasskey,
} from '@/server/auth/devices.ts'

/** Signs out one other device of the user's. Already signed out counts as done. */
export async function endSessionAction(id: string): Promise<void> {
  const { user, sessionId } = await requireSession()
  await endSession(getDb(), user.id, sessionId, String(id))
  refresh()
}

/** Signs out every device of the user's but this one. */
export async function endOtherSessionsAction(): Promise<void> {
  const { user, sessionId } = await requireSession()
  await endOtherSessions(getDb(), user.id, sessionId)
  refresh()
}

/** Removes one of the user's passkeys; false when it is their last one, or already gone. */
export async function removePasskeyAction(id: string): Promise<boolean> {
  const { user } = await requireSession()
  const removed = await removePasskey(getDb(), user.id, String(id))
  refresh()
  return removed
}
