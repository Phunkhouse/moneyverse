import { describe, expect, it } from 'vitest'
import {
  afterAnswer,
  changed,
  messageOf,
  newEntry,
  nextToSend,
  restored,
  withdrawn,
  type WaitingEntry,
} from './entry.ts'

const payload = {
  kind: 'expense' as const,
  date: '2026-12-22',
  accountId: 'acc',
  amount: '129',
  categoryId: 'food',
}
const look = {
  amountMinor: 12_900,
  currency: 'CZK' as const,
  category: 'Jídlo',
  account: 'Karta',
}
const entry = (over: Partial<WaitingEntry> = {}): WaitingEntry => ({
  ...newEntry({ id: 'a', userId: 'me', payload, look }, 1),
  ...over,
})
const ok = { status: 'ok' } as const

describe('changing a waiting entry', () => {
  it('stays a new entry while it was never sent', () => {
    const next = changed(entry(), { ...payload, amount: '150' }, look)
    expect(messageOf(next)).toMatchObject({
      action: 'save',
      revised: false,
      payload: { amount: '150' },
    })
  })

  it('asks the server to keep the new version once a send was started', () => {
    const next = changed(entry({ tried: true }), payload, look)
    expect(messageOf(next)).toMatchObject({ action: 'save', revised: true })
  })

  it('sends a refused entry again', () => {
    const refused = entry({ tried: true, problem: 'Zkontrolujte údaje.' })
    expect(nextToSend([refused], 'me', new Set())).toBeNull()
    expect(
      nextToSend([changed(refused, payload, look)], 'me', new Set()),
    ).not.toBeNull()
  })
})

describe('deleting a waiting entry', () => {
  it('drops one never sent, and takes back one the server may have', () => {
    expect(withdrawn(entry())).toBeNull()
    const next = withdrawn(entry({ tried: true }))
    expect(next && messageOf(next)).toEqual({
      id: 'a',
      userId: 'me',
      action: 'withdraw',
    })
  })
})

describe('undoing a deletion', () => {
  it('outlives the answer to the deletion, and brings its own version', () => {
    const before = entry({ tried: true })
    const gone = withdrawn(before)!
    const back = restored(before)
    expect(afterAnswer(back, gone.version, ok)).toBe(back)
    expect(messageOf(back)).toMatchObject({ action: 'save', revised: true })
  })

  it('still has the server keep a change made after it', () => {
    // The sheet was opened before the first try, so its copy does not know of it.
    const back = restored(entry())
    const next = changed(back, { ...payload, amount: '150' }, look)
    expect(messageOf(next)).toMatchObject({ revised: true })
  })
})

describe("the server's answer", () => {
  it('removes a confirmed entry and keeps a refused one with its reason', () => {
    expect(afterAnswer(entry(), 1, ok)).toBeNull()
    expect(
      afterAnswer(entry(), 1, { status: 'refused', message: 'Archivováno' }),
    ).toMatchObject({ problem: 'Archivováno' })
  })

  it('keeps an entry changed or deleted while it was on its way', () => {
    const sent = entry({ tried: true })
    const edited = changed(sent, { ...payload, amount: '150' }, look)
    expect(afterAnswer(edited, sent.version, ok)).toBe(edited)
    const gone = withdrawn(sent)!
    expect(afterAnswer(gone, sent.version, ok)).toBe(gone)
  })
})

describe('the order of sending', () => {
  it('is oldest first, for this user, each version once', () => {
    const entries = [
      entry({ id: 'late', createdAt: 3 }),
      entry({ id: 'early', createdAt: 2 }),
      entry({ id: 'theirs', userId: 'other', createdAt: 1 }),
    ]
    expect(nextToSend(entries, 'me', new Set())?.id).toBe('early')
    expect(nextToSend(entries, 'me', new Set(['early 1']))?.id).toBe('late')
    expect(nextToSend(entries, 'me', new Set(['early 1', 'late 1']))).toBeNull()
  })
})
