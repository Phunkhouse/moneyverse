import { describe, expect, it } from 'vitest'
import { displayIn } from './display.ts'
import { RateBook, type StoredRate } from './rates.ts'
import { CALENDAR_MONTH } from './types.ts'

const eur = (validFor: string, rateMilli: number): StoredRate => ({
  validFor,
  currency: 'EUR',
  amount: 1,
  rateMilli,
})
const book = new RateBook(
  [
    eur('2026-10-08', 20_000),
    eur('2026-10-30', 24_000),
    eur('2026-11-30', 25_000),
    eur('2026-12-21', 24_500),
  ],
  new Map([
    ['2026-10-08', '2026-10-08'],
    ['2026-10-31', '2026-10-30'],
    ['2026-11-30', '2026-11-30'],
    ['2026-12-21', '2026-12-21'],
  ]),
)
const today = '2026-12-21'
const euros = displayIn('EUR', book, today, CALENDAR_MONTH)

describe('totals in another currency (R-23, ADR 0011)', () => {
  it("converts a past month at its last day's rate and the running one at today's", () => {
    expect(euros.currency).toBe('EUR')
    expect(euros.inMonth(240_000, '2026-10')).toBe(10_000)
    expect(euros.inMonth(240_000, '2026-11')).toBe(9_600)
    expect(euros.inMonth(245_000, '2026-12')).toBe(10_000)
  })

  it("follows the user's own month", () => {
    // October started on the 9th of September, so its last day is 8 October.
    const own = displayIn('EUR', book, today, 9)
    expect(own.inMonth(200_000, '2026-09')).toBe(10_000)
  })

  it("converts a day at that day's rate", () => {
    expect(euros.onDay(-2_500, '2026-11-30')).toBe(-100)
  })

  it('rounds half away from zero, debts too', () => {
    // 0.125 CZK at 25 CZK is half a cent.
    expect(euros.inMonth(13, '2026-11')).toBe(1)
    expect(euros.inMonth(12, '2026-11')).toBe(0)
    expect(euros.inMonth(-13, '2026-11')).toBe(-1)
  })

  it("marks a rate that is not the day's own", () => {
    expect(euros.estimatedIn('2026-12')).toBe(false)
    expect(euros.estimatedOn('2026-12-20')).toBe(true)
    const tomorrow = displayIn('EUR', book, '2026-12-22', CALENDAR_MONTH)
    expect(tomorrow.estimatedIn('2026-12')).toBe(true)
    expect(tomorrow.inMonth(245_000, '2026-12')).toBe(10_000)
  })

  it('changes nothing in crowns, or while the currency has no rate', () => {
    for (const currency of ['CZK', 'USD'] as const) {
      const display = displayIn(currency, book, today, CALENDAR_MONTH)
      expect(display.currency).toBe('CZK')
      expect(display.inMonth(12_345, '2026-10')).toBe(12_345)
      expect(display.onDay(12_345, today)).toBe(12_345)
      expect(display.estimatedOn('2026-12-20')).toBe(false)
    }
  })
})
