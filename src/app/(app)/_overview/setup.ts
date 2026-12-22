import { VALUE_TRACKED, type AccountType } from '@/server/money/types.ts'

export type SetupSteps = {
  accounts: boolean
  investments: boolean
  budgets: boolean
  recurring: boolean
}

/** Which first steps are done, or null once all are: only then does the checklist go away. */
export function setupSteps(
  types: AccountType[],
  budgets: boolean,
  recurring: boolean,
): SetupSteps | null {
  const investments = types.some((type) => VALUE_TRACKED.has(type))
  const accounts = types.some((type) => !VALUE_TRACKED.has(type))
  return accounts && investments && budgets && recurring
    ? null
    : { accounts, investments, budgets, recurring }
}
