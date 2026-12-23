import { describe, expect, it } from 'vitest'
import { accountTotals } from './totals.ts'

const monthEnd = '2026-12-31'
const item = (openedOn: string, minor: number, czk: number | null) => ({
  account: { openedOn },
  balance: { minor, czk, estimated: false },
})

describe('accountTotals', () => {
  it('does not report a missing rate for an account opening in a later month', () => {
    const totals = accountTotals(
      [item('2026-01-01', 1_000, 1_000), item('2027-01-01', 5_000, null)],
      monthEnd,
    )
    expect(totals).toEqual({
      netWorth: 1000,
      assets: 1_000,
      debts: 0,
      estimated: false,
      missingRate: false,
    })
  })

  it('reports a missing rate for an open account, unless it is empty', () => {
    expect(
      accountTotals([item('2026-12-01', 405, null)], monthEnd),
    ).toMatchObject({
      assets: 0,
      missingRate: true,
    })
    expect(
      accountTotals([item('2026-12-01', 0, null)], monthEnd),
    ).toMatchObject({
      missingRate: false,
    })
  })

  it('adds debts apart from assets', () => {
    expect(
      accountTotals(
        [item('2026-01-01', 900, 900), item('2026-01-01', -300, -300)],
        monthEnd,
      ),
    ).toMatchObject({ assets: 900, debts: -300 })
  })
})
