import { describe, expect, it } from 'vitest'
import type { AccountType } from '@/server/money/types.ts'
import { previewAccounts } from './preview.ts'
import { setupSteps } from './setup.ts'

describe('setupSteps', () => {
  const today = '2026-12-21'

  it('lists both steps before the first account, however old the entries', () => {
    const none = { accounts: false, investments: false }
    expect(setupSteps([], null, today)).toEqual(none)
    expect(setupSteps([], '2020-01-01', today)).toEqual(none)
  })

  it('marks what is there, and goes away when both are', () => {
    expect(setupSteps(['checking'], null, today)).toEqual({
      accounts: true,
      investments: false,
    })
    expect(setupSteps(['crypto'], null, today)).toEqual({
      accounts: false,
      investments: true,
    })
    expect(setupSteps(['savings', 'retirement'], null, today)).toBeNull()
  })

  it('goes away 30 days after the first entry with a step still open', () => {
    expect(setupSteps(['checking'], '2026-11-21', today)).not.toBeNull()
    expect(setupSteps(['checking'], '2026-11-20', today)).toBeNull()
  })
})

describe('previewAccounts', () => {
  const item = (name: string, type: AccountType, czk: number | null) => ({
    account: { name, type },
    balance: { czk },
  })
  const names = (items: ReturnType<typeof item>[], count?: number) =>
    previewAccounts(items, count).map((i) => i.account.name)

  it('keeps one account of every group, then the largest, in the order of Účty', () => {
    const items = [
      item('Penze', 'retirement', 1),
      item('Bitcoin', 'crypto', 900),
      item('Akcie', 'brokerage', 800),
      item('Rezerva', 'savings', 2),
      item('Karta', 'credit_card', -700),
      item('Hotovost', 'checking', 3),
      item('Běžný', 'checking', 600),
    ]
    expect(names(items, 5)).toEqual([
      'Karta',
      'Rezerva',
      'Bitcoin',
      'Akcie',
      'Penze',
    ])
    expect(names(items)).toHaveLength(6)
  })

  it('shows every account when there are few, with or without a rate', () => {
    expect(
      names([item('Cesty', 'checking', null), item('Běžný', 'checking', 5)]),
    ).toEqual(['Běžný', 'Cesty'])
  })
})
