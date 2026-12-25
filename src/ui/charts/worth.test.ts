import { describe, expect, it } from 'vitest'
import type { IsoDate } from '../format.ts'
import {
  dateTicks,
  lineRange,
  placeNames,
  stack,
  ticksWithin,
} from './worth.ts'

const layer = (id: string, ...values: (number | null)[]) => ({
  id,
  name: id,
  values,
})

describe('stack', () => {
  it('puts layers on each other, and what is owed under zero', () => {
    const { bands, range } = stack([
      layer('a', 10, 20),
      layer('card', -5, -3),
      layer('b', 1, 2),
      layer('loan', -1, -1),
    ])
    expect(bands.map((b) => [b.id, b.inner, b.outer])).toEqual([
      ['a', [0, 0], [10, 20]],
      ['card', [0, 0], [-5, -3]],
      ['b', [10, 20], [11, 22]],
      ['loan', [-5, -3], [-6, -4]],
    ])
    expect(range[0]).toBeLessThan(-6)
    expect(range[1]).toBeGreaterThan(22)
  })

  it('draws a layer only where it has something, growing from nothing', () => {
    const { bands } = stack([
      layer('new', null, null, null, 4, 4),
      layer('overdrawn', 3, 0, -2, 0, 0),
      layer('empty', 0, 0, 0, 0, 0),
    ])
    expect(bands.map((b) => [b.id, b.below, b.from, b.to])).toEqual([
      ['new', false, 2, 4],
      ['overdrawn', false, 0, 1],
      ['overdrawn', true, 1, 3],
    ])
  })

  it('has zero at its foot when nothing is owed', () => {
    expect(stack([layer('a', 10, 20)]).range[0]).toBe(0)
  })
})

describe('lineRange', () => {
  it('covers every value, and draws a small change small', () => {
    const [low, high] = lineRange([100, 40, 60])
    expect(low).toBeLessThan(40)
    expect(high).toBeGreaterThan(100)
    const [from, to] = lineRange([100_000, 99_900])
    expect(to - from).toBeGreaterThan(8_000)
    expect(lineRange([0, 900])[0]).toBe(0)
    expect(lineRange([-900, -10])[1]).toBe(0)
    for (const values of [
      [0, 0],
      [-500, -500],
    ]) {
      const [a, b] = lineRange(values)
      expect(a).toBeLessThan(b)
    }
  })
})

describe('ticksWithin', () => {
  it('has round values, all inside the range', () => {
    expect(ticksWithin([-30, 1_040], 4)).toEqual([0, 500, 1_000])
    expect(ticksWithin([-1_100, -400], 4)).toEqual([-1_000, -800, -600, -400])
  })
})

describe('placeNames', () => {
  const xs = [0, 100, 200, 300]
  const y = (value: number) => 200 - value

  it('names only layers with room, in the middle of them', () => {
    const { bands } = stack([
      layer('Low', 5, 5, 5, 5),
      layer('Tall', 60, 60, 60, 60),
    ])
    expect(placeNames(bands, xs, y)).toEqual([
      { id: 'Tall', name: 'Tall', x: 290, y: 165 },
    ])
  })

  it('moves left when more names fit there', () => {
    const { bands } = stack([
      layer('Shrinks', 60, 60, 60, 1),
      layer('Stays', 60, 60, 60, 60),
    ])
    const names = placeNames(bands, xs, y)
    expect(names.map((n) => n.id)).toEqual(['Shrinks', 'Stays'])
    expect(names[0].x).toBeLessThanOrEqual(200)
  })
})

describe('dateTicks', () => {
  const texts = (days: string[], room: number) =>
    dateTicks(days as IsoDate[], room).map((t) => t.day)

  it('writes days over a short period, its ends included', () => {
    expect(texts(['2026-11-01', '2026-11-30'], 3)).toEqual([
      '2026-11-01',
      '2026-11-16',
      '2026-11-30',
    ])
    expect(texts(['2026-11-01', '2026-11-02'], 4)).toHaveLength(2)
  })

  it('writes months over a longer one, the newest always', () => {
    expect(texts(['2026-08-20', '2026-11-20'], 4)).toEqual([
      '2026-09-01',
      '2026-10-01',
      '2026-11-01',
    ])
    const year = texts(['2025-11-20', '2026-11-20'], 4)
    expect(year.length).toBeLessThanOrEqual(4)
    expect(year.at(-1)).toBe('2026-11-01')
  })
})
