import { describe, expect, it } from 'vitest'
import type { AccountType } from '@/server/money/types.ts'
import { formatsFor } from '@/ui/format.ts'
import { previewAccounts } from './preview.ts'
import { setupSteps } from './setup.ts'

describe('setupSteps', () => {
  it('marks what is there, and goes away only when all are', () => {
    expect(setupSteps([], false, false)).toEqual({
      accounts: false,
      investments: false,
      budgets: false,
      recurring: false,
    })
    expect(setupSteps(['checking', 'savings'], false, false)).toEqual({
      accounts: true,
      investments: false,
      budgets: false,
      recurring: false,
    })
    expect(setupSteps(['savings', 'crypto'], false, false)).toEqual({
      accounts: true,
      investments: true,
      budgets: false,
      recurring: false,
    })
    expect(setupSteps(['savings', 'retirement'], true, true)).toBeNull()
    expect(setupSteps(['savings', 'retirement'], true, false)).toMatchObject({
      budgets: true,
      recurring: false,
    })
  })
})

describe('previewAccounts', () => {
  const item = (name: string, type: AccountType, czk: number | null) => ({
    account: { name, type },
    balance: { czk },
  })
  const names = (items: ReturnType<typeof item>[], count?: number) =>
    previewAccounts(formatsFor('cs').compareNames, items, count).map(
      (i) => i.account.name,
    )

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
