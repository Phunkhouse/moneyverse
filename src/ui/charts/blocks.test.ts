import { describe, expect, it } from 'vitest'
import { blockLayouts, sharesOf, topBlocks, type Place } from './blocks.ts'

const items = (...amounts: number[]) => amounts.map((minor) => ({ minor }))
const area = ({ width, height }: Place) => width * height

describe('topBlocks', () => {
  it('puts the largest first and leaves out what has no spending', () => {
    const { shown, rest } = topBlocks(items(20, 0, 50, 10, 40))
    expect(shown.map((b) => b.minor)).toEqual([50, 40, 20, 10])
    expect(rest).toEqual([])
  })

  it('joins all but three from five on', () => {
    const { shown, rest } = topBlocks(items(1, 5, 4, 3, 2))
    expect(shown.map((b) => b.minor)).toEqual([5, 4, 3])
    expect(rest.map((b) => b.minor)).toEqual([2, 1])
  })
})

describe('sharesOf', () => {
  it('follows the amounts', () => {
    expect(sharesOf([75, 25], [0.2, 0.2])).toEqual([0.75, 0.25])
  })

  it('keeps the least share, and the others in proportion', () => {
    const [a, b, c] = sharesOf([600, 300, 1], [0.2, 0.2, 0.2])
    expect(c).toBe(0.2)
    expect(a / b).toBeCloseTo(2)
    expect(a + b + c).toBeCloseTo(1)
  })

  it('holds one that falls short only because another was held', () => {
    const shares = sharesOf([80, 21, 1], [0.2, 0.2, 0.2])
    expect(shares[1]).toBe(0.2)
    expect(shares[2]).toBe(0.2)
    expect(shares[0]).toBeCloseTo(0.6)
  })

  it('divides what there is when the least shares do not fit', () => {
    expect(sharesOf([9, 1], [0.9, 0.9])).toEqual([0.5, 0.5])
  })
})

describe('blockLayouts', () => {
  const layouts = (amounts: number[], need = 60) =>
    blockLayouts(
      amounts,
      amounts.map(() => need),
    )
  const sizes = [
    [640],
    [1240, 460],
    [900, 300, 200],
    [23750, 13960, 5120, 15590],
    [1_000_000, 3, 2, 1],
    [25, 25, 25, 25],
  ]

  it.each(sizes.map((amounts) => [amounts]))(
    'fills the whole space without overlaps: %j',
    (amounts) => {
      for (const need of [60, 90])
        for (const { places } of Object.values(layouts(amounts, need))) {
          expect(places).toHaveLength(amounts.length)
          expect(places.reduce((sum, p) => sum + area(p), 0)).toBeCloseTo(1)
          for (const [i, a] of places.entries()) {
            expect(a.x + a.width).toBeLessThanOrEqual(1.000001)
            expect(a.y + a.height).toBeLessThanOrEqual(1.000001)
            for (const b of places.slice(i + 1)) {
              const across =
                Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
              const down =
                Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
              expect(Math.min(across, down)).toBeLessThan(0.000001)
            }
          }
        }
    },
  )

  it('leaves each block room for its name and amount', () => {
    for (const amounts of sizes)
      for (const need of [60, 90]) {
        const { narrow, wide } = layouts(amounts, need)
        for (const [{ places, height }, px] of [
          [narrow, 250],
          [wide, 340],
        ] as const)
          for (const p of places) {
            expect(p.width * px).toBeGreaterThanOrEqual(need - 0.001)
            expect(p.height * height).toBeGreaterThanOrEqual(100)
          }
      }
  })

  it('follows the amounts where nothing is too small', () => {
    const [a, b] = layouts([1240, 460]).narrow.places
    expect(a.width).toBeCloseTo(1240 / 1700, 1)
    expect(area(a)).toBeGreaterThan(area(b))
    const wide = layouts([23750, 13960, 5120, 15590]).wide.places
    expect(wide[0].width).toBeCloseTo(23750 / 58420)
    expect(area(wide[1])).toBeGreaterThan(area(wide[2]))
  })

  it('has the largest across a phone and at the left on a computer', () => {
    const { narrow, wide } = layouts([50, 30, 20, 10])
    expect(narrow.places[0].width).toBe(1)
    expect(new Set(narrow.places.slice(1).map((p) => p.y)).size).toBe(1)
    expect(wide.places[0].height).toBe(1)
    expect(wide.places[1].x).toBe(wide.places[0].width)
  })

  it('gives a long word room where all of them have it', () => {
    const [, , c] = blockLayouts(
      [500, 300, 50, 50],
      [60, 60, 60, 60],
      [60, 60, 85, 60],
    ).narrow.places
    expect(c.width * 250).toBeCloseTo(85)
    const tight = blockLayouts(
      [500, 300, 50, 50],
      [80, 80, 80, 80],
      [80, 90, 90, 90],
    )
    expect(tight.narrow.places[2].width * 250).toBeCloseTo(80)
  })

  it('gives long amounts another row on a phone', () => {
    const { places, height } = layouts([50, 30, 20, 10], 90).narrow
    expect(places.map((p) => p.width === 1)).toEqual([true, true, false, false])
    expect(height).toBeGreaterThan(300)
  })
})
