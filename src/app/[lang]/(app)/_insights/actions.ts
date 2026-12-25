'use server'

import { requireUser } from '@/app/_lib/session.ts'
import { worthBetween } from '@/app/_lib/money.ts'
import { isDay } from '@/server/money/calendar.ts'
import type { WorthGraph } from '@/server/money/worth-graph.ts'

/** Net worth between two days of the user's choice; null when they are not days. */
export async function worthBetweenAction(
  from: string,
  to: string,
): Promise<WorthGraph | null> {
  const user = await requireUser()
  if (!isDay(from) || !isDay(to)) return null
  return worthBetween(user.id, from, to)
}
