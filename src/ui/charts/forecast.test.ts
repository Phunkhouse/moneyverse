import { describe, expect, it } from 'vitest'
import { costLabelStart, curveDays, topOf, valueOn } from './forecast.ts'

const spentByDay = [0, 100, 100, 400, 400]
const likely = { mid: 1_000, low: 800, high: 1_400 }
const drawn = { days: 10, spentByDay, cost: 1_200, likely }

describe('topOf', () => {
  it('leaves room above whichever is highest', () => {
    expect(topOf(drawn)).toBeGreaterThan(1_400)
    expect(topOf({ ...drawn, likely: null })).toBeGreaterThan(1_200)
    expect(topOf({ ...drawn, spentByDay: [0, 9_000] })).toBeGreaterThan(9_000)
  })
})

describe('curveDays', () => {
  it('goes through the start and the last day so far, about every three weeks of a year', () => {
    expect(curveDays(365, 50)).toEqual([0, 20, 50])
    expect(curveDays(365, 365).length).toBeLessThan(22)
    expect(curveDays(365, 365).at(-1)).toBe(365)
  })

  it('takes every day of a short round, and only the start before it begins', () => {
    expect(curveDays(14, 3)).toEqual([0, 1, 2, 3])
    expect(curveDays(365, 0)).toEqual([0])
    expect(curveDays(365, 1)).toEqual([0, 1])
  })

  it('never repeats a day or goes back', () => {
    for (const days of [28, 31, 90, 181, 365, 730])
      for (let day = 1; day <= days; day++) {
        const through = curveDays(days, day)
        expect(through[0]).toBe(0)
        expect(through.at(-1)).toBe(day)
        for (let i = 1; i < through.length; i++)
          expect(through[i]).toBeGreaterThan(through[i - 1])
      }
  })
})

describe('valueOn', () => {
  it('is exact up to today', () => {
    expect(valueOn(drawn, 2)).toEqual({ spent: 100 })
    expect(valueOn(drawn, 4)).toEqual({ spent: 400 })
  })

  it('widens to the likely range on the last day', () => {
    expect(valueOn(drawn, 7)).toEqual({ low: 600, high: 900 })
    expect(valueOn(drawn, 10)).toEqual({ low: 800, high: 1_400 })
  })

  it('knows nothing ahead without a forecast', () => {
    expect(valueOn({ ...drawn, likely: null }, 5)).toBeNull()
  })
})

describe('costLabelStart', () => {
  const label = { share: 0.3, gap: 0.02, today: true }
  const year = (day: number, spent: number, high: number | null) => ({
    days: 100,
    spentByDay: Array.from({ length: day + 1 }, (_, d) => (spent * d) / day),
    cost: 1_000,
    likely: high === null ? null : { mid: high, low: high, high },
  })

  it('stands at the left while spending stays under the cost there', () => {
    expect(costLabelStart(year(60, 500, 900), label)).toBe(0)
    expect(costLabelStart(year(60, 1_500, 2_000), label)).toBe(0)
  })

  it('starts after today’s line when that would cross it', () => {
    expect(costLabelStart(year(10, 100, null), label)).toBeCloseTo(0.12)
    expect(
      costLabelStart(year(10, 100, null), { ...label, today: false }),
    ).toBe(0)
  })

  it('has no place where spending or the range is over the cost, or where it is too long', () => {
    expect(costLabelStart(year(60, 3_000, 4_000), label)).toBeNull()
    expect(costLabelStart(year(10, 100, 9_000), label)).toBeNull()
    expect(
      costLabelStart(year(50, 500, 900), { ...label, share: 0.6 }),
    ).toBeNull()
  })
})
