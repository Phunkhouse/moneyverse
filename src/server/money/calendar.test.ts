import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  assertDay,
  daysBetween,
  firstDayOf,
  isDay,
  isMonthStart,
  lastDayOf,
  monthOf,
} from './calendar.ts'
import { CALENDAR_MONTH, LAST_DAY } from './types.ts'

const period = (month: string, start: number) => [
  firstDayOf(month, start),
  lastDayOf(month, start),
]

describe('the days the app accepts (MON-134)', () => {
  it('are from 1970 to 2099, so a mistyped year is refused', () => {
    expect(['1970-01-01', '2026-02-28', '2099-12-31'].every(isDay)).toBe(true)
    for (const day of ['0226-01-01', '1026-01-01', '1969-12-31', '2100-01-01'])
      expect(() => assertDay(day, 'date')).toThrow('date must be')
  })
})

describe('a user’s month (R-31, ADR 0008)', () => {
  it('is the calendar month by default', () => {
    expect(period('2026-02', CALENDAR_MONTH)).toEqual([
      '2026-02-01',
      '2026-02-28',
    ])
    expect(monthOf('2026-02-28', CALENDAR_MONTH)).toBe('2026-02')
  })

  it('starts on a set day and turns there, also over a new year', () => {
    expect(period('2026-12', 8)).toEqual(['2026-12-08', '2027-01-07'])
    expect(monthOf('2026-12-07', 8)).toBe('2026-11')
    expect(monthOf('2026-12-08', 8)).toBe('2026-12')
    expect(monthOf('2027-01-07', 8)).toBe('2026-12')
    expect(monthOf('2027-01-08', 8)).toBe('2027-01')
  })

  it('is named after the month most of its days are in', () => {
    expect(period('2026-11', 8)).toEqual(['2026-11-08', '2026-12-07'])
    expect(period('2026-12', 25)).toEqual(['2026-11-25', '2026-12-24'])
    expect(monthOf('2026-12-25', 25)).toBe('2027-01')
    // The two sides of the rule.
    expect(firstDayOf('2026-07', 16)).toBe('2026-07-16')
    expect(firstDayOf('2026-07', 17)).toBe('2026-06-17')
  })

  it('starts on the last day of short and long months alike', () => {
    expect(period('2026-02', LAST_DAY)).toEqual(['2026-01-31', '2026-02-27'])
    expect(period('2026-03', LAST_DAY)).toEqual(['2026-02-28', '2026-03-30'])
    expect(period('2028-03', LAST_DAY)).toEqual(['2028-02-29', '2028-03-30'])
    expect(period('2026-05', LAST_DAY)).toEqual(['2026-04-30', '2026-05-30'])
    expect(monthOf('2028-02-28', LAST_DAY)).toBe('2028-02')
    expect(monthOf('2028-02-29', LAST_DAY)).toBe('2028-03')
    expect(monthOf('2026-12-31', LAST_DAY)).toBe('2027-01')
  })

  it('gives every day one month, without a gap, for every start', () => {
    const starts = [...Array.from({ length: 28 }, (_, i) => i + 1), LAST_DAY]
    for (const start of starts) {
      expect(isMonthStart(start)).toBe(true)
      let month = monthOf('2027-01-01', start)
      // Two years with a leap day.
      for (let day = '2027-01-01'; day < '2029-01-01'; day = addDays(day, 1)) {
        const now = monthOf(day, start)
        if (now !== month) {
          expect([start, now]).toEqual([start, addMonths(month, 1)])
          expect([start, firstDayOf(now, start)]).toEqual([start, day])
          month = now
        }
        expect(
          day >= firstDayOf(now, start) && day <= lastDayOf(now, start),
        ).toBe(true)
      }
    }
  })

  it('accepts 1 to 28 and the last day only', () => {
    for (const bad of [0, 29, 30, 32, 1.5, '8', null, undefined, NaN])
      expect(isMonthStart(bad)).toBe(false)
  })

  it('counts days across a clock change', () => {
    expect(daysBetween('2026-03-08', '2026-04-07')).toBe(30)
  })
})
