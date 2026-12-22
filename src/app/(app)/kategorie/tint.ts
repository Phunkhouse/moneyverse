import type { Tint } from '@/ui/kit/index.ts'

/** The grounds of the two groups, as the account groups on Účty have theirs. */
export const KIND_TINT = {
  expense: 'terra',
  income: 'sage',
} as const satisfies Record<string, Tint>
