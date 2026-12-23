import { describe, expect, it } from 'vitest'
import { dropAt, moved, shiftOf } from './order.ts'

const rows = [0, 50, 100, 170].map((top, i) => ({
  top,
  height: i === 2 ? 70 : 50,
}))

describe('ordering by dragging', () => {
  it('moves an item either way', () => {
    expect(moved(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
    expect(moved(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c'])
  })

  it('takes a place once past the middle of the row there', () => {
    expect(dropAt(rows, 0, 0)).toBe(0)
    expect(dropAt(rows, 0, 49)).toBe(0)
    expect(dropAt(rows, 0, 51)).toBe(1)
    expect(dropAt(rows, 0, 109)).toBe(1)
    expect(dropAt(rows, 0, 111)).toBe(2)
    expect(dropAt(rows, 3, -59)).toBe(3)
    expect(dropAt(rows, 3, -61)).toBe(2)
  })

  it('stays in the list, however far the row is dragged', () => {
    expect(dropAt(rows, 1, 9_000)).toBe(3)
    expect(dropAt(rows, 1, -9_000)).toBe(0)
  })

  it('makes room only between the two places', () => {
    expect([0, 1, 2, 3].map((i) => shiftOf(i, { from: 0, to: 2 }))).toEqual([
      0, -1, -1, 0,
    ])
    expect([0, 1, 2, 3].map((i) => shiftOf(i, { from: 3, to: 2 }))).toEqual([
      0, 0, 1, 0,
    ])
  })
})
