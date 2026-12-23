import type { AccountGroup, AccountType } from '@/server/money/types.ts'
import type { Tint } from '@/ui/kit/Card.tsx'

/** The account groups in the order Účty shows them; ACCOUNT_GROUP says which account is where. */
export const DISPLAY_GROUPS = [
  { key: 'everyday', tint: 'ochre' },
  { key: 'savings', tint: 'sage' },
  { key: 'investments', tint: 'slate' },
  { key: 'retirement', tint: 'plum' },
] as const satisfies readonly {
  key: AccountGroup
  tint: Tint
}[]

/** The opening balance as the form shows it: a card's debt as a positive number. */
export function openingForForm(type: AccountType, minor: number): string {
  const shown = type === 'credit_card' ? -minor : minor
  if (shown === 0) return ''
  const sign = shown < 0 ? '-' : ''
  const abs = Math.abs(shown)
  const whole = Math.floor(abs / 100)
  const cents = abs % 100
  return `${sign}${whole}${cents ? `,${String(cents).padStart(2, '0')}` : ''}`
}
