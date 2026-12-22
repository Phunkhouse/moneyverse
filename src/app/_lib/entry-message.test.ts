import { describe, expect, it } from 'vitest'
import { readEntryMessage } from './entry-message.ts'

const payload = {
  kind: 'expense',
  date: '2026-12-22',
  accountId: 'acc',
  amount: '129',
  categoryId: 'food',
  toAccountId: null,
}
const save = { id: 'a', userId: 'me', action: 'save', payload }

describe('readEntryMessage', () => {
  it('reads an entry and a withdrawal', () => {
    expect(readEntryMessage(JSON.stringify(save))).toEqual({
      ...save,
      revised: false,
    })
    expect(
      readEntryMessage('{"id":"a","userId":"me","action":"withdraw"}'),
    ).toEqual({ id: 'a', userId: 'me', action: 'withdraw' })
  })

  it.each([
    ['not JSON', '<html>'],
    ['null', 'null'],
    ['no user', JSON.stringify({ ...save, userId: undefined })],
    ['another action', JSON.stringify({ ...save, action: 'erase' })],
    ['no payload', JSON.stringify({ ...save, payload: null })],
    [
      'a number as the amount',
      JSON.stringify({ ...save, payload: { ...payload, amount: 129 } }),
    ],
    [
      'another kind',
      JSON.stringify({ ...save, payload: { ...payload, kind: 'gift' } }),
    ],
    [
      'an object as the note',
      JSON.stringify({ ...save, payload: { ...payload, note: {} } }),
    ],
  ])('refuses %s', (_, text) => expect(() => readEntryMessage(text)).toThrow())
})
