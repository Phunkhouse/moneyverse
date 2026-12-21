import { VALUE_TRACKED, type AccountType } from '@/server/money/types.ts'

export type SetupSteps = { accounts: boolean; investments: boolean }

/** Which first steps are done, or null once both are: only then does the checklist go away. */
export function setupSteps(types: AccountType[]): SetupSteps | null {
  const investments = types.some((type) => VALUE_TRACKED.has(type))
  const accounts = types.some((type) => !VALUE_TRACKED.has(type))
  return accounts && investments ? null : { accounts, investments }
}
