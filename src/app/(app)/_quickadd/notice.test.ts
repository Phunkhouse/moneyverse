import { describe, expect, it } from 'vitest'
import { afterUndo, type Shown } from './notice.ts'

const saved: Shown = {
  id: 1,
  message: 'Uloženo 129 Kč · Jídlo',
  undo: async () => ({ message: '' }),
}
const ok = { message: 'Vráceno zpět' }
const failed = { message: 'Transakci se nepodařilo vrátit.', problem: true }

describe('afterUndo', () => {
  it('says what Undo did in the same toast, without its action', () => {
    expect(afterUndo(saved, 1, ok, 2)).toEqual({
      id: 1,
      message: 'Vráceno zpět',
      undo: undefined,
    })
  })

  it('shows a new toast when the old one was closed meanwhile', () => {
    expect(afterUndo(null, 1, ok, 2)).toEqual({
      id: 2,
      message: 'Vráceno zpět',
    })
  })

  it('leaves a newer toast alone', () => {
    const newer: Shown = { ...saved, id: 5, message: 'Uloženo 50 Kč · Doprava' }
    expect(afterUndo(newer, 1, ok, 6)).toBe(newer)
  })

  it('makes a failure a new toast that stays, whatever is shown', () => {
    for (const current of [saved, null, { ...saved, id: 5 }]) {
      expect(afterUndo(current, 1, failed, 9)).toEqual({
        id: 9,
        message: failed.message,
        problem: true,
      })
    }
  })
})
