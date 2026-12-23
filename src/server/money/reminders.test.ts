import { describe, expect, it } from 'vitest'
import { nextValueMonth, reminderClosed, valueDue } from './reminders.ts'

const openedIn = '2026-01'

describe('nextValueMonth', () => {
  it('counts from the last value, over the new year too', () => {
    expect(nextValueMonth('monthly', '2026-11')).toBe('2026-12')
    expect(nextValueMonth('quarterly', '2026-11')).toBe('2027-02')
    expect(nextValueMonth('half_yearly', '2026-11')).toBe('2027-05')
    expect(nextValueMonth('yearly', '2026-11')).toBe('2027-11')
    expect(nextValueMonth('never', '2026-11')).toBeNull()
  })
})

describe('valueDue', () => {
  it('asks every month without its own value, also under a later one', () => {
    const entered = ['2026-10', '2026-12']
    const due = (month: string) =>
      valueDue('monthly', { month, entered, openedIn })
    expect([due('2026-10'), due('2026-11'), due('2026-12')]).toEqual([
      false,
      true,
      false,
    ])
  })

  it('waits for the third month, then stays due until a value is entered', () => {
    const due = (month: string, entered: string[]) =>
      valueDue('quarterly', { month, entered, openedIn })
    expect(due('2026-08', ['2026-06'])).toBe(false)
    expect(due('2026-09', ['2026-06'])).toBe(true)
    expect(due('2026-10', ['2026-06'])).toBe(true)
    // Entered a month late, so the next one moves with it.
    expect(due('2026-12', ['2026-06', '2026-10'])).toBe(false)
    expect(due('2027-01', ['2026-06', '2026-10'])).toBe(true)
  })

  it('is not due for last month once the running one has a value', () => {
    expect(
      valueDue('quarterly', {
        month: '2026-11',
        entered: ['2026-06', '2026-12'],
        openedIn,
      }),
    ).toBe(false)
  })

  it('counts from the opening value while there is no other', () => {
    const due = (month: string) =>
      valueDue('half_yearly', { month, entered: [], openedIn })
    expect([due('2026-06'), due('2026-07')]).toEqual([false, true])
    // A monthly one is due for the month it opened in, as before.
    expect(
      valueDue('monthly', { month: openedIn, entered: [], openedIn }),
    ).toBe(true)
  })

  it('never asks when told so', () => {
    expect(valueDue('never', { month: '2030-01', entered: [], openedIn })).toBe(
      false,
    )
  })
})

describe('reminderClosed', () => {
  it('lasts for the month closed and comes back with the next one, over a new year too', () => {
    expect(reminderClosed(null, '2026-12')).toBe(false)
    expect(reminderClosed('2026-12', '2026-12')).toBe(true)
    expect(reminderClosed('2026-12', '2027-01')).toBe(false)
    // A changed first day of the month can make an earlier month the last one again.
    expect(reminderClosed('2026-12', '2026-11')).toBe(true)
  })
})
