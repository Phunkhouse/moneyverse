import { describe, expect, it } from 'vitest'
import type { AccountType } from '@/server/money/types.ts'
import { accountGroups } from './groups.ts'

const item = (
  type: AccountType,
  czk: number | null,
  { archived = false, months = [] as (number | null)[] } = {},
) => ({
  account: { type, archived },
  balance: { czk },
  months: months.map((value, i) => ({
    month: `2026-0${i + 1}`,
    minor: value ?? 500,
    czk: value,
  })),
})
const minors = (trend: { minor: number }[]) => trend.map((m) => m.minor)
const byKey = (items: ReturnType<typeof item>[]) =>
  Object.fromEntries(accountGroups(items).map((g) => [g.key, g]))

describe('accountGroups', () => {
  it('takes shares of the assets, and debts only from the totals', () => {
    const groups = byKey([
      item('checking', 300),
      item('credit_card', -100),
      item('savings', 100),
      item('retirement', 600),
    ])
    expect(groups.everyday).toMatchObject({ total: 200, share: 0.3 })
    expect(groups.savings.share).toBe(0.1)
    expect(groups.investments).toMatchObject({ share: 0, items: [] })
    expect(groups.retirement.share).toBe(0.6)
  })

  it('counts an archived account it is given, but does not list it', () => {
    const { savings } = byKey([
      item('savings', 100, { months: [50, 100] }),
      item('savings', 100, { archived: true, months: [70, 100] }),
      item('checking', 200),
    ])
    expect(savings).toMatchObject({
      share: 0.5,
      total: 200,
      archived: 1,
    })
    expect(minors(savings.trend)).toEqual([120, 200])
    expect(savings.items).toHaveLength(1)
  })

  it('has no shares without assets', () => {
    expect(byKey([item('credit_card', -100)]).everyday.share).toBe(0)
  })

  it('starts the trend after the last month with a missing rate', () => {
    const { everyday } = byKey([
      item('checking', 3, { months: [1, 2, 3] }),
      item('checking', 30, { months: [null, 20, 30] }),
    ])
    expect(everyday.trend).toEqual([
      { month: '2026-02', minor: 22 },
      { month: '2026-03', minor: 33 },
    ])
  })

  it('shows totals and each month of the trend converted, shares unchanged', () => {
    const [everyday] = accountGroups(
      [item('checking', 300, { months: [100, 200] }), item('savings', 100)],
      (czk, month) => (month === '2026-01' ? czk / 10 : czk / 100),
    )
    expect(everyday).toMatchObject({ total: 3, share: 0.75 })
    expect(minors(everyday.trend)).toEqual([10, 2])
  })
})
