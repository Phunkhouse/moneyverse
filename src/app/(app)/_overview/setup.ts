import { addDays } from '@/server/money/calendar.ts'
import {
  VALUE_TRACKED,
  type AccountType,
  type Day,
} from '@/server/money/types.ts'

/** How long the checklist stays with a step open, so having no investments is not a chore. */
const DAYS_SHOWN = 30

export type SetupSteps = { accounts: boolean; investments: boolean }

/**
 * Which first steps are done, or null when the checklist has nothing more to say: both are done,
 * or the first entry is over a month old. Without any account it always shows.
 */
export function setupSteps(
  types: AccountType[],
  firstEntry: Day | null,
  today: Day,
): SetupSteps | null {
  const investments = types.some((type) => VALUE_TRACKED.has(type))
  const accounts = types.some((type) => !VALUE_TRACKED.has(type))
  if (types.length === 0) return { accounts, investments }
  if (accounts && investments) return null
  if (firstEntry !== null && addDays(firstEntry, DAYS_SHOWN) < today)
    return null
  return { accounts, investments }
}
