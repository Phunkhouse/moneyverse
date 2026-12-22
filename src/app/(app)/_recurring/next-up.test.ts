import { describe, expect, it } from 'vitest'
import { monthlyArrivals, nextUp } from './next-up.ts'

describe('nextUp', () => {
  it('puts what waits first, then what comes next, and leaves out what is done', () => {
    const states = [
      'confirmed',
      'planned',
      'due',
      'skipped',
      'planned',
    ] as const
    const items = states.map((state, id) => ({ id, state }))
    expect(nextUp(items).map((i) => i.id)).toEqual([2, 1, 4])
    expect(nextUp(items, 2).map((i) => i.id)).toEqual([2, 1])
  })
})

describe('monthlyArrivals', () => {
  it('adds the monthly transfers to an account, in its currency', () => {
    const to = (
      toAccountId: string | null,
      amount: number,
      everyMonths = 1,
    ) => ({
      toAccountId,
      toAmountMinor: toAccountId ? amount : null,
      everyMonths,
    })
    expect([
      ...monthlyArrivals([
        to('savings', 7_500_00),
        to('savings', 500_00),
        to('savings', 9_000_00, 3),
        to(null, 499_00),
      ]),
    ]).toEqual([['savings', 8_000_00]])
  })
})
