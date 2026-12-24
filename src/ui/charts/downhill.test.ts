import { describe, expect, it } from 'vitest'
import { cornerIsFree, downhill } from './downhill.ts'

describe('downhill', () => {
  it('goes from the full budget down to today', () => {
    const { line, zero, today } = downhill([1000, 900, 400], 4)
    expect(line.map((p) => p.x)).toEqual([0, 0.25, 0.5])
    expect(line[0].y).toBeCloseTo(0.035)
    expect(zero).toBeCloseTo(0.99)
    expect(today).toBe(line[2])
    // 40 % is left, so today is 60 % of the way down.
    expect(today.y).toBeCloseTo(0.035 + 0.6 * (0.99 - 0.035))
  })

  it('makes room below zero only once something is over', () => {
    const { zero, today } = downhill([1000, 500, -200], 4)
    expect(zero).toBeLessThan(0.9)
    expect(today.y).toBeGreaterThan(zero)
    expect(today.y).toBeLessThan(0.99)
  })

  it('still draws a budget that rounds to zero in the currency shown', () => {
    for (const left of [
      [0, 0],
      [0, 0, -5],
    ]) {
      const { line, zero } = downhill(left, 30)
      for (const y of [zero, ...line.map((p) => p.y)]) {
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(1)
      }
    }
  })
})

describe('cornerIsFree', () => {
  const free = (left: number[], width = 0.3) =>
    cornerIsFree(downhill(left, 10), { width, height: 0.27 })

  it('is taken while the line is still high near the end', () => {
    // 80 % left on the 8th of 10.
    expect(free([100, 95, 95, 90, 90, 85, 85, 80, 80])).toBe(false)
    expect(free([100, 95, 95, 90, 90, 85, 85, 80, 80, 80, 80])).toBe(false)
    expect(free([100, 80, 60, 50, 40, 40, 40, 40, 40])).toBe(true)
  })

  it('counts the way to zero and the even pace', () => {
    expect(free([100])).toBe(true)
    // The same lines under a figure as wide as 80 % of the chart.
    expect(free([100], 0.8)).toBe(false)
    expect(free([100, 0], 0.8)).toBe(false)
    // Untouched until the 6th: the dots are still high where the figure starts.
    expect(free([100, 100, 100, 100, 100, 100, 100], 0.35)).toBe(false)
  })

  it('is free over budget', () => {
    expect(free([100, 60, -20, -20, -20])).toBe(true)
  })
})
