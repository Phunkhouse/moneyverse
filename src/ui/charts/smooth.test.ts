import { describe, expect, it } from 'vitest'
import { dayPoints, smooth, type Curve } from './smooth.ts'

/** The curve's height at `t` from its start (0) to its end (1). */
const at = ({ from, c1, c2, to }: Curve, t: number) =>
  (1 - t) ** 3 * from.y +
  3 * (1 - t) ** 2 * t * c1.y +
  3 * (1 - t) * t ** 2 * c2.y +
  t ** 3 * to.y

const series = [
  [89_690, 86_730, 86_730, 86_340, 85_100, 84_540, 81_190, 78_910, 77_720],
  [39_890, 39_890, 91_890, 91_170, 89_690],
  [5, 900, 4, 901, 3, 3, 3, 1_000_000, 2],
  [-300, -20_000, 500, 0],
  [10, 20],
]

describe('smooth', () => {
  it.each(series.map((s) => [s]))(
    'passes through every day and never past two neighbours: %j',
    (balances) => {
      const points = dayPoints(balances, 14)
      const curves = smooth(points)
      expect(curves).toHaveLength(points.length - 1)
      curves.forEach((curve, i) => {
        expect(at(curve, 0)).toBeCloseTo(points[i].y)
        expect(at(curve, 1)).toBeCloseTo(points[i + 1].y)
        const [low, high] = [points[i].y, points[i + 1].y].sort((a, b) => a - b)
        for (let t = 0; t <= 1; t += 0.05) {
          expect(at(curve, t)).toBeGreaterThanOrEqual(low - 1e-9)
          expect(at(curve, t)).toBeLessThanOrEqual(high + 1e-9)
        }
      })
    },
  )

  it('never goes past a neighbour when the days are unevenly apart', () => {
    const points = [0, 0.1, 1, 5, 5.2].map((x, i) => ({
      x,
      y: [3, 9, 10, 2, 1.9][i],
    }))
    smooth(points).forEach((curve, i) => {
      const [low, high] = [points[i].y, points[i + 1].y].sort((a, b) => a - b)
      for (let t = 0; t <= 1; t += 0.05) {
        expect(at(curve, t)).toBeGreaterThanOrEqual(low - 1e-9)
        expect(at(curve, t)).toBeLessThanOrEqual(high + 1e-9)
      }
    })
  })

  it('has no corner at a day in the middle of a fall', () => {
    const [a, b] = smooth(dayPoints([100, 80, 20], 3))
    const end = (a.to.y - a.c2.y) / (a.to.x - a.c2.x)
    const start = (b.c1.y - b.from.y) / (b.c1.x - b.from.x)
    expect(end).toBeCloseTo(start)
    expect(end).toBeGreaterThan(0)
  })

  it('has nothing to draw for one day', () => {
    expect(smooth(dayPoints([500], 14))).toEqual([])
  })
})

describe('dayPoints', () => {
  it('goes from the left to today at the right, the highest at the top', () => {
    const points = dayPoints([100, 0, 50], 3)
    expect(points.map((p) => p.x)).toEqual([0, 0.5, 1])
    expect(points[0].y).toBeLessThan(points[2].y)
    expect(points[2].y).toBeLessThan(points[1].y)
  })

  it('starts later with fewer days', () => {
    expect(dayPoints([1, 2, 3], 14).map((p) => p.x * 13)).toEqual([11, 12, 13])
    expect(dayPoints([1], 14)[0].x).toBe(1)
  })

  it('draws a small purchase small, and a large one over the whole height', () => {
    const fall = (from: number, to: number) => {
      const [a, b] = dayPoints([from, to], 2)
      return b.y - a.y
    }
    expect(fall(100_000, 99_800)).toBeLessThan(0.03)
    expect(fall(100_000, 50_000)).toBeCloseTo(0.75)
  })

  it('draws an unchanged balance, also of nothing, in the middle', () => {
    for (const balance of [0, 500, -500]) {
      const [a, b] = dayPoints([balance, balance], 2)
      expect(a.y).toBe(b.y)
      expect(a.y).toBeCloseTo(0.485)
    }
  })
})
