import { describe, expect, it } from 'vitest'
import { CALENDAR_MONTH } from './types.ts'
import type { Display } from './display.ts'
import {
  dayTotals,
  monthInNumbers,
  newestDays,
  sumOfDays,
  type Entry,
} from './entries.ts'

const entry = (part: Partial<Entry>): Entry => ({
  kind: 'expense',
  date: '2026-12-05',
  accountId: 'bank',
  amountMinor: 10_000,
  currency: 'CZK',
  czk: part.amountMinor ?? 10_000,
  estimated: false,
  ...part,
})
const euro = (part: Partial<Entry>) =>
  entry({
    accountId: 'travel',
    currency: 'EUR',
    amountMinor: 1_200,
    czk: 29_700,
    ...part,
  })

describe('dayTotals', () => {
  it('takes expenses from income and leaves transfers out', () => {
    const totals = dayTotals([
      entry({ kind: 'income', amountMinor: 50_000 }),
      entry({ amountMinor: 12_345 }),
      entry({ kind: 'transfer', amountMinor: 999_900 }),
      entry({ kind: 'transfer', date: '2026-12-04' }),
    ])
    expect(totals).toEqual({
      '2026-12-05': {
        total: { minor: 37_655, currency: 'CZK' },
        foreign: null,
        converted: false,
        estimated: false,
      },
    })
  })

  it('keeps a foreign day in its own currency beside the CZK value', () => {
    expect(
      dayTotals([
        euro({}),
        euro({ kind: 'income', amountMinor: 200, czk: 4_950 }),
      ])['2026-12-05'],
    ).toEqual({
      total: { minor: -24_750, currency: 'CZK' },
      foreign: { minor: -1_000, currency: 'EUR' },
      converted: true,
      estimated: false,
    })
  })

  it('adds different currencies in CZK only, and marks an estimated rate', () => {
    expect(
      dayTotals([entry({}), euro({ estimated: true })])['2026-12-05'],
    ).toEqual({
      total: { minor: -39_700, currency: 'CZK' },
      foreign: null,
      converted: true,
      estimated: true,
    })
  })

  it('gives no CZK total when a rate is missing', () => {
    const totals = dayTotals([euro({ czk: null }), euro({})])
    expect(totals['2026-12-05']).toMatchObject({
      total: null,
      foreign: { minor: -2_400 },
    })
  })

  it('counts one account alone when asked', () => {
    const totals = dayTotals([entry({}), euro({})], 'travel')
    expect(totals['2026-12-05']).toMatchObject({
      total: { minor: -29_700, currency: 'CZK' },
      foreign: { minor: -1_200, currency: 'EUR' },
    })
  })
})

describe('dayTotals in the currency shown (R-23)', () => {
  const euros: Display = {
    currency: 'EUR',
    onDay: (czkMinor) => czkMinor / 25,
    inMonth: (czkMinor) => czkMinor / 25,
    estimatedOn: () => true,
    estimatedIn: () => true,
  }

  it('puts a day in crowns beside its converted total', () => {
    expect(dayTotals([entry({})], undefined, euros)['2026-12-05']).toEqual({
      total: { minor: -400, currency: 'EUR' },
      foreign: { minor: -10_000, currency: 'CZK' },
      converted: true,
      estimated: true,
    })
  })

  it('sums a day in that currency exactly, even without a rate', () => {
    expect(
      dayTotals([euro({ czk: null }), euro({})], undefined, euros)[
        '2026-12-05'
      ],
    ).toEqual({
      total: { minor: -2_400, currency: 'EUR' },
      foreign: null,
      converted: false,
      estimated: false,
    })
  })
})

describe('monthInNumbers', () => {
  it('sums the month, counts transfers as entries only and can be negative', () => {
    expect(
      monthInNumbers(
        [
          entry({ kind: 'income', amountMinor: 20_000 }),
          entry({ amountMinor: 5_000, date: '2026-12-31' }),
          euro({}),
          entry({ kind: 'transfer', amountMinor: 999_900 }),
          entry({ date: '2026-11-30' }),
          entry({ date: '2027-01-01' }),
        ],
        '2026-12',
        CALENDAR_MONTH,
      ),
    ).toEqual({
      month: '2026-12',
      incomeCzk: 20_000,
      spentCzk: 34_700,
      savedCzk: -14_700,
      entries: 4,
      estimated: false,
      missingRate: false,
    })
  })

  it('says when an entry has no rate', () => {
    expect(
      monthInNumbers([euro({ czk: null })], '2026-12', CALENDAR_MONTH),
    ).toMatchObject({
      spentCzk: 0,
      entries: 1,
      missingRate: true,
    })
  })
})

describe('sumOfDays', () => {
  it('adds up the days, without transfers', () => {
    const totals = dayTotals([
      entry({ kind: 'income', amountMinor: 50_000 }),
      entry({ date: '2026-12-04', amountMinor: 12_345 }),
      entry({ kind: 'transfer', amountMinor: 999_900 }),
    ])
    expect(sumOfDays(totals)).toEqual({
      minor: 37_655,
      currency: 'CZK',
      converted: false,
      estimated: false,
    })
  })

  it('marks a sum with a converted or an estimated day', () => {
    const totals = dayTotals([
      entry({}),
      euro({ date: '2026-12-04', estimated: true }),
    ])
    expect(sumOfDays(totals)).toEqual({
      minor: -39_700,
      currency: 'CZK',
      converted: true,
      estimated: true,
    })
  })

  it('has no sum when a day has no rate, and none for transfers only', () => {
    expect(
      sumOfDays(
        dayTotals([entry({}), euro({ date: '2026-12-04', czk: null })]),
      ),
    ).toBe('missingRate')
    expect(sumOfDays(dayTotals([entry({ kind: 'transfer' })]))).toBeNull()
  })
})

describe('newestDays', () => {
  const days = ['12', '12', '11', '11', '11', '10'].map((day) =>
    entry({ date: `2026-12-${day}` }),
  )
  const taken = (atLeast: number) => newestDays(days, atLeast).length

  it('takes whole days, so a day at the edge has its real total', () => {
    expect([1, 2, 3, 4, 5].map(taken)).toEqual([2, 2, 5, 5, 5])
    const newest = newestDays(days, 3)
    expect(dayTotals(newest)['2026-12-11']).toEqual(
      dayTotals(days)['2026-12-11'],
    )
  })

  it('takes everything when there is no more, or one long day', () => {
    expect([6, 7, 100].map(taken)).toEqual([6, 6, 6])
    expect(newestDays([], 100)).toEqual([])
    expect(newestDays(days.slice(2, 5), 1)).toHaveLength(3)
  })
})
