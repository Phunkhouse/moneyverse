import { describe, expect, it } from 'vitest'
import { farYear, monthlyArrivals, nextUp, waits } from './next-up.ts'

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

describe('waits', () => {
  it('is true only for a due payment that is not confirmed by itself', () => {
    expect(waits({ state: 'due', automaticAt: null })).toBe(true)
    expect(waits({ state: 'due', automaticAt: '12:00' })).toBe(false)
    expect(waits({ state: 'planned', automaticAt: null })).toBe(false)
  })
})

describe('farYear', () => {
  it('names the year only from the same month of another year on', () => {
    const today = '2026-12-29'
    expect(farYear('2027-01-02', today)).toBeNull()
    expect(farYear('2027-11-30', today)).toBeNull()
    expect(farYear('2027-12-01', today)).toBe('2027')
    expect(farYear('2028-12-29', today)).toBe('2028')
    expect(farYear('2025-12-30', today)).toBe('2025')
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
