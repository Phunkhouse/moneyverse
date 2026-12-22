import { describe, expect, it } from 'vitest'
import { calendarGrid } from './calendar-grid.ts'

describe('calendarGrid', () => {
  it.each([
    // November 2026 starts on a Sunday, February 2027 on a Monday, February 2028 is a leap one.
    ['2026-11', 6, 30],
    ['2027-02', 0, 28],
    ['2028-02', 1, 29],
    ['2026-12', 1, 31],
  ])('%s has %i empty places and %i days', (month, lead, count) => {
    const grid = calendarGrid(month)
    expect(grid.lead).toBe(lead)
    expect(grid.days).toHaveLength(count)
    expect(grid.days.at(-1)).toBe(`${month}-${count}`)
  })
})
