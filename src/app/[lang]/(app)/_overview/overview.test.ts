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
  const item = (
    name: string,
    type: AccountType,
    czk: number | null,
    overviewPosition: number | null = null,
  ) => ({
    account: { id: name, name, type, overviewPosition },
    balance: { czk },
  })
  const names = (
    items: ReturnType<typeof item>[],
    uses: Record<string, number> = {},
    count?: number,
  ) =>
    previewAccounts(
      formatsFor('cs').compareNames,
      items,
      new Map(Object.entries(uses)),
      count,
    ).shown.map((i) => i.account.name)

  const many = [
    item('Penze', 'retirement', 190_000),
    item('Fond', 'managed_fund', 480_000),
    item('Akcie', 'brokerage', 350_000),
    item('Bitcoin', 'crypto', 260_000),
    item('Spoření', 'savings', 210_000),
    item('Rezerva', 'savings', 90_000),
    item('Karta', 'credit_card', -18_000),
    item('Běžný', 'checking', 4_200),
  ]

  it('keeps a small account that is used, beside a larger debt and larger accounts (MON-76)', () => {
    // The largest fill the places left, in the order of Účty.
    expect(names(many, { Běžný: 40, Karta: 25 })).toEqual([
      'Karta',
      'Běžný',
      'Spoření',
      'Fond',
      'Akcie',
      'Bitcoin',
    ])
  })

  it('prefers more use, and between equal use the larger one', () => {
    expect(names(many, { Běžný: 9, Rezerva: 1, Penze: 1 }, 2)).toEqual([
      'Běžný',
      'Penze',
    ])
  })

  it('goes by size, a debt included, when none was used', () => {
    expect(names(many, {}, 3)).toEqual(['Fond', 'Akcie', 'Bitcoin'])
    expect(
      names(
        [item('Karta', 'credit_card', -700), item('Běžný', 'checking', 600)],
        {},
        1,
      ),
    ).toEqual(['Karta'])
  })

  it('follows the user’s order across groups, with new accounts last (MON-72)', () => {
    const own = [
      item('Nový', 'checking', 900_000),
      item('Běžný', 'checking', 5, 2),
      item('Spoření', 'savings', 7, 0),
      item('Fond', 'managed_fund', 3, 1),
    ]
    const uses = new Map([['Nový', 50]])
    const { shown, rest, arranged } = previewAccounts(
      formatsFor('cs').compareNames,
      own,
      uses,
      3,
    )
    expect(shown.map((i) => i.account.name)).toEqual([
      'Spoření',
      'Fond',
      'Běžný',
    ])
    expect(rest.map((i) => i.account.name)).toEqual(['Nový'])
    expect(arranged).toBe(true)
  })

  it('says which accounts are left out while it picks them itself', () => {
    const { shown, rest, arranged } = previewAccounts(
      formatsFor('cs').compareNames,
      many,
      new Map(),
      6,
    )
    expect(shown).toHaveLength(6)
    expect(rest.map((i) => i.account.name)).toEqual(['Karta', 'Běžný'])
    expect(arranged).toBe(false)
  })

  it('shows every account when there are few, with or without a rate', () => {
    expect(
      names([item('Cesty', 'checking', null), item('Běžný', 'checking', 5)]),
    ).toEqual(['Běžný', 'Cesty'])
  })
})
