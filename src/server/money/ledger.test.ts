import { readFile } from 'node:fs/promises'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { eq, sql } from 'drizzle-orm'
import { category, moneyTransaction } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import {
  listAccounts,
  createAccount,
  createCategory,
  countByAccount,
  createTransaction,
  deleteMonthValue,
  deleteTransaction,
  findAccount,
  getSettings,
  openingFromForm,
  receiveTransaction,
  listCategories,
  listTransactions,
  setDisplayCurrency,
  setIncludeArchived,
  setLanguage,
  setNumberFormat,
  setMonthStart,
  setMonthValue,
  setRemindersClosedFor,
  updateCategory,
  updateAccount,
  updateTransaction,
  withdrawTransaction,
} from './ledger.ts'
import {
  ACCOUNT_TYPES,
  CURRENCIES,
  type ColorName,
  ICON_COLORS,
  ICONS,
  type IconName,
} from './types.ts'

// Invented names and amounts only (public repository).
let db: Db
let cleanup: () => Promise<void>
let me: string
let other: string

beforeEach(async () => {
  ;({ db, cleanup } = await createTestDb())
  me = await createTestUser(db, 'Já')
  other = await createTestUser(db, 'Někdo jiný')
})
afterEach(() => cleanup())

const id = () => crypto.randomUUID()
// Categories have no archive function yet (the categories PR adds it); set the flag directly.
const archiveCategory = (categoryId: string) =>
  db.update(category).set({ archived: true }).where(eq(category.id, categoryId))
const checking = (userId = me, currency: 'CZK' | 'EUR' = 'CZK') =>
  createAccount(db, userId, {
    name: 'Běžný účet',
    type: 'checking',
    currency,
    openedOn: '2026-01-01',
  })

describe('accounts', () => {
  it('creates every account type (AC-5)', async () => {
    for (const type of ACCOUNT_TYPES) {
      const account = await createAccount(db, me, {
        name: `Účet ${type}`,
        type,
        currency: 'CZK',
        openedOn: '2026-01-01',
      })
      expect(account.type).toBe(type)
    }
  })

  it('validates input on the server', async () => {
    const base = {
      name: 'X',
      type: 'checking',
      currency: 'CZK',
      openedOn: '2026-01-01',
    } as const
    await expect(
      createAccount(db, me, { ...base, name: '  ' }),
    ).rejects.toThrow('name')
    await expect(
      createAccount(db, me, { ...base, type: 'loan' as never }),
    ).rejects.toThrow('type')
    await expect(
      createAccount(db, me, { ...base, currency: 'GBP' as never }),
    ).rejects.toThrow('currency')
    await expect(
      createAccount(db, me, { ...base, openedOn: '2026-02-30' }),
    ).rejects.toThrow('openedOn')
    await expect(
      createAccount(db, me, { ...base, openingBalanceMinor: 1.5 }),
    ).rejects.toThrow('minor')
  })

  it('refuses an empty change and a malformed id with INVALID', async () => {
    const account = await checking()
    await expect(updateAccount(db, me, account.id, {})).rejects.toMatchObject({
      code: 'INVALID',
    })
    await expect(
      updateAccount(db, me, 'not-a-uuid', { name: 'X' }),
    ).rejects.toMatchObject({ code: 'INVALID' })
    await expect(
      deleteMonthValue(db, me, { accountId: 'not-a-uuid', month: '2026-10' }),
    ).rejects.toMatchObject({ code: 'INVALID' })
  })

  it('does not let one user change another user’s account', async () => {
    const theirs = await checking(other)
    await expect(
      updateAccount(db, me, theirs.id, { name: 'Moje' }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})

describe('opening balances from the form', () => {
  it('stores a card’s typed debt as negative and refuses a negative debt', () => {
    expect(openingFromForm('credit_card', 950_000)).toBe(-950_000)
    expect(openingFromForm('credit_card', 0)).toBe(0)
    expect(() => openingFromForm('credit_card', -500_000)).toThrow('positive')
    expect(openingFromForm('checking', -500_000)).toBe(-500_000)
    expect(openingFromForm('brokerage', 500_000)).toBe(500_000)
  })

  it('finds only the user’s own account, by its stored type', async () => {
    const card = await createAccount(db, me, {
      name: 'Karta',
      type: 'credit_card',
      currency: 'CZK',
      openedOn: '2026-01-01',
    })
    expect((await findAccount(db, me, card.id)).type).toBe('credit_card')
    await expect(findAccount(db, other, card.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})

describe('archived accounts and categories', () => {
  it('take no new entries, but edits of existing ones still work', async () => {
    const account = await checking()
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const txId = id()
    const input = {
      kind: 'expense' as const,
      date: '2026-11-26',
      accountId: account.id,
      amountMinor: 100,
      categoryId: food.id,
    }
    await createTransaction(db, me, txId, input)
    await updateAccount(db, me, account.id, { archived: true })
    await archiveCategory(food.id)

    await expect(createTransaction(db, me, id(), input)).rejects.toThrow(
      'archived',
    )
    const edited = await updateTransaction(db, me, txId, {
      ...input,
      amountMinor: 150,
    })
    expect(edited.amountMinor).toBe(150)

    // Moving an entry onto another archived account is still refused.
    const old = await checking()
    await updateAccount(db, me, old.id, { archived: true })
    await expect(
      updateTransaction(db, me, txId, { ...input, accountId: old.id }),
    ).rejects.toThrow('archived')
  })

  it('take an entry back when a deletion or an edit is undone (R-3)', async () => {
    const [from, to, open] = [
      await checking(),
      await checking(),
      await checking(),
    ]
    const [old, food] = await Promise.all(
      ['Staré', 'Jídlo'].map((name) =>
        createCategory(db, me, { kind: 'expense', name }),
      ),
    )
    const common = { date: '2026-11-26', accountId: from.id, amountMinor: 100 }
    const inputs = [
      { ...common, kind: 'expense' as const, categoryId: old.id },
      { ...common, kind: 'transfer' as const, toAccountId: to.id },
    ]
    const ids = [id(), id()]
    for (const [i, input] of inputs.entries())
      await createTransaction(db, me, ids[i], input)
    for (const { id: gone } of [from, to])
      await updateAccount(db, me, gone, { archived: true })
    await archiveCategory(old.id)

    const now = { ...common, accountId: open.id, categoryId: food.id }
    for (const [i, input] of inputs.entries()) {
      const before = await deleteTransaction(db, me, ids[i])
      const back = await createTransaction(db, me, ids[i], input, {
        undo: true,
      })
      expect(back).toMatchObject({ ...input, id: before.id })

      await updateTransaction(db, me, ids[i], { ...now, kind: 'expense' })
      await expect(updateTransaction(db, me, ids[i], input)).rejects.toThrow(
        'archived',
      )
      expect(
        await updateTransaction(db, me, ids[i], input, { undo: true }),
      ).toMatchObject(input)
    }
  })

  it("still refuse another user's when undoing", async () => {
    const [mine, theirs] = [await checking(), await checking(other)]
    const [myFood, theirFood] = await Promise.all(
      [me, other].map((user) =>
        createCategory(db, user, { kind: 'expense', name: 'Jídlo' }),
      ),
    )
    const input = {
      kind: 'expense' as const,
      date: '2026-11-26',
      accountId: mine.id,
      amountMinor: 100,
      categoryId: myFood.id,
    }
    const saved = id()
    await createTransaction(db, me, saved, input)
    for (const wrong of [
      { ...input, accountId: theirs.id },
      { ...input, categoryId: theirFood.id },
    ]) {
      const undo = { undo: true }
      await expect(
        createTransaction(db, me, id(), wrong, undo),
      ).rejects.toThrow('not found')
      await expect(
        updateTransaction(db, me, saved, wrong, undo),
      ).rejects.toThrow('not found')
    }
  })
})

describe('transactions', () => {
  it('saves a repeated save once (idempotent)', async () => {
    const account = await checking()
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const input = {
      kind: 'expense' as const,
      date: '2026-11-26',
      accountId: account.id,
      amountMinor: 12_900,
      categoryId: food.id,
      what: 'Oběd',
    }
    const txId = id()
    const first = await createTransaction(db, me, txId, input)
    const second = await createTransaction(db, me, txId, input)
    expect(second).toEqual(first)
    expect(await listTransactions(db, me)).toHaveLength(1)
    await expect(
      createTransaction(db, me, txId, { ...input, amountMinor: 13_000 }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
  })

  it('does not reveal or reuse another user’s transaction id', async () => {
    const mine = await checking()
    const theirs = await checking(other)
    const myCat = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const theirCat = await createCategory(db, other, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const txId = id()
    const base = {
      kind: 'expense' as const,
      date: '2026-11-26',
      amountMinor: 100,
    }
    await createTransaction(db, other, txId, {
      ...base,
      accountId: theirs.id,
      categoryId: theirCat.id,
    })
    await expect(
      createTransaction(db, me, txId, {
        ...base,
        accountId: mine.id,
        categoryId: myCat.id,
      }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    await expect(deleteTransaction(db, me, txId)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(
      updateTransaction(db, me, txId, {
        ...base,
        accountId: mine.id,
        categoryId: myCat.id,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('refuses another user’s account or category (AC-12)', async () => {
    const mine = await checking()
    const theirs = await checking(other)
    const myCat = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const theirCat = await createCategory(db, other, {
      kind: 'expense',
      name: 'Bydlení',
    })
    const base = {
      kind: 'expense' as const,
      date: '2026-11-26',
      amountMinor: 100,
    }
    await expect(
      createTransaction(db, me, id(), {
        ...base,
        accountId: theirs.id,
        categoryId: myCat.id,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(
      createTransaction(db, me, id(), {
        ...base,
        accountId: mine.id,
        categoryId: theirCat.id,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(
      createTransaction(db, me, id(), {
        kind: 'transfer',
        date: '2026-11-26',
        amountMinor: 100,
        accountId: mine.id,
        toAccountId: theirs.id,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('has the database refuse a cross-user row even if code skipped the check', async () => {
    const theirs = await checking(other)
    await expect(
      db.insert(moneyTransaction).values({
        id: id(),
        userId: me,
        kind: 'transfer',
        date: '2026-11-26',
        accountId: theirs.id,
        amountMinor: 100,
        toAccountId: (await checking()).id,
        toAmountMinor: 100,
      }),
    ).rejects.toSatisfy((error: { cause?: unknown }) =>
      String(error.cause).includes('FOREIGN KEY constraint failed'),
    )
  })

  it('checks amounts, categories and transfer shapes', async () => {
    const czk = await checking()
    const eur = await checking(me, 'EUR')
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const salary = await createCategory(db, me, {
      kind: 'income',
      name: 'Mzda',
    })
    const base = { date: '2026-11-26', accountId: czk.id }
    await expect(
      createTransaction(db, me, id(), {
        ...base,
        kind: 'expense',
        amountMinor: 0,
        categoryId: food.id,
      }),
    ).rejects.toThrow('positive')
    await expect(
      createTransaction(db, me, id(), {
        ...base,
        kind: 'expense',
        amountMinor: 100,
        categoryId: salary.id,
      }),
    ).rejects.toThrow('expense category')
    await expect(
      createTransaction(db, me, id(), {
        ...base,
        kind: 'transfer',
        amountMinor: 100,
        toAccountId: czk.id,
      }),
    ).rejects.toThrow('two different')
    await expect(
      createTransaction(db, me, id(), {
        ...base,
        kind: 'transfer',
        amountMinor: 100,
        toAccountId: eur.id,
      }),
    ).rejects.toThrow('toAmountMinor')
    await expect(
      createTransaction(db, me, id(), {
        ...base,
        kind: 'transfer',
        amountMinor: 100,
        toAccountId: (await checking()).id,
        toAmountMinor: 99,
      }),
    ).rejects.toThrow('one amount')
    await expect(
      createTransaction(db, me, 'not-a-uuid', {
        ...base,
        kind: 'expense',
        amountMinor: 100,
        categoryId: food.id,
      }),
    ).rejects.toThrow('UUID')
  })

  it('keeps both amounts of a CZK to EUR transfer (AC-15)', async () => {
    const czk = await checking()
    const eur = await checking(me, 'EUR')
    const tx = await createTransaction(db, me, id(), {
      kind: 'transfer',
      date: '2026-11-26',
      accountId: czk.id,
      amountMinor: 250_000,
      toAccountId: eur.id,
      toAmountMinor: 10_150,
    })
    expect(tx).toMatchObject({ amountMinor: 250_000, toAmountMinor: 10_150 })
  })

  it('returns a deleted transaction so Undo can save it again', async () => {
    const account = await checking()
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
    })
    const txId = id()
    const input = {
      kind: 'expense' as const,
      date: '2026-11-26',
      accountId: account.id,
      amountMinor: 100,
      categoryId: food.id,
    }
    await createTransaction(db, me, txId, input)
    const deleted = await deleteTransaction(db, me, txId)
    expect(await listTransactions(db, me)).toHaveLength(0)
    await createTransaction(db, me, deleted.id, input)
    expect(await listTransactions(db, me)).toHaveLength(1)
  })
})

describe('categories and monthly values', () => {
  it('refuses a duplicate category name regardless of case', async () => {
    await createCategory(db, me, { kind: 'expense', name: 'Jídlo' })
    await expect(
      createCategory(db, me, { kind: 'expense', name: 'jídlo' }),
    ).rejects.toMatchObject({
      code: 'CONFLICT',
    })
    const other_ = await createCategory(db, me, {
      kind: 'expense',
      name: 'Doprava',
    })
    await expect(
      updateCategory(db, me, other_.id, { name: 'JÍDLO' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    expect(
      (await updateCategory(db, me, other_.id, { name: 'MHD', archived: true }))
        .archived,
    ).toBe(true)
    await expect(updateCategory(db, me, other_.id, {})).rejects.toMatchObject({
      code: 'INVALID',
    })
    // The same name is fine for income and for another user.
    await createCategory(db, me, { kind: 'income', name: 'Jídlo' })
    await createCategory(db, other, { kind: 'expense', name: 'Jídlo' })
  })

  it('asks for a value monthly until told otherwise, only by its owner (R-9)', async () => {
    const fund = await createAccount(db, me, {
      name: 'Fond',
      type: 'managed_fund',
      currency: 'CZK',
      openedOn: '2026-01-01',
    })
    expect(fund.valueReminder).toBe('monthly')
    const changed = await updateAccount(db, me, fund.id, {
      valueReminder: 'yearly',
    })
    expect(changed).toMatchObject({ name: 'Fond', valueReminder: 'yearly' })
    await expect(
      updateAccount(db, me, fund.id, { valueReminder: 'daily' as never }),
    ).rejects.toMatchObject({ code: 'INVALID' })
    await expect(
      updateAccount(db, other, fund.id, { valueReminder: 'never' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect((await findAccount(db, me, fund.id)).valueReminder).toBe('yearly')
  })

  it('keeps a category’s icon, one of the set, with a default for each kind (R-26)', async () => {
    const food = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jídlo',
      icon: 'cart',
    })
    expect(food.icon).toBe('cart')
    const plain = await createCategory(db, me, {
      kind: 'expense',
      name: 'Jiné',
    })
    const pay = await createCategory(db, me, { kind: 'income', name: 'Mzda' })
    expect([plain.icon, pay.icon]).toEqual(['tag', 'cash'])

    const changed = await updateCategory(db, me, food.id, { icon: 'cup' })
    expect(changed).toMatchObject({ name: 'Jídlo', icon: 'cup' })
    // A rename alone leaves the icon.
    expect(
      (await updateCategory(db, me, food.id, { name: 'Kavárny' })).icon,
    ).toBe('cup')

    const unknown = 'dragon' as IconName
    await expect(
      createCategory(db, me, { kind: 'expense', name: 'X', icon: unknown }),
    ).rejects.toMatchObject({ code: 'INVALID' })
    await expect(
      updateCategory(db, me, food.id, { icon: unknown }),
    ).rejects.toMatchObject({ code: 'INVALID' })
    await expect(
      updateCategory(db, other, food.id, { icon: 'bag' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('gives categories from before icons a fitting one in the migration', async () => {
    const names = ['Potraviny', 'Restaurace a kavárny', 'Bydlení', 'Školka']
    for (const name of names)
      await createCategory(db, me, { kind: 'expense', name })
    await createCategory(db, me, { kind: 'income', name: 'Mzda' })
    // The state right after the migration's first statement: every row has the column's default.
    await db.run(sql`update category set icon = 'tag'`)
    const file = await readFile('drizzle/0003_category_icon.sql', 'utf8')
    await db.run(sql.raw(file.split('--> statement-breakpoint')[1]))
    expect(
      Object.fromEntries(
        (await listCategories(db, me)).map((c) => [c.name, c.icon]),
      ),
    ).toEqual({
      Potraviny: 'cart',
      'Restaurace a kavárny': 'cup',
      Bydlení: 'home',
      Školka: 'tag',
      Mzda: 'cash',
    })
  })

  it('keeps an account’s icon and colour, each from its set (R-27)', async () => {
    const chosen = await createAccount(db, me, {
      name: 'Chata',
      type: 'savings',
      currency: 'CZK',
      openedOn: '2026-01-01',
      icon: 'home',
    })
    // The colour was not chosen, so it is the type's.
    expect(chosen).toMatchObject({ icon: 'home', color: 'sage' })

    const changed = await updateAccount(db, me, chosen.id, { color: 'clay' })
    expect(changed).toMatchObject({ icon: 'home', color: 'clay' })
    expect(
      await updateAccount(db, me, chosen.id, { name: 'Chalupa' }),
    ).toMatchObject({ icon: 'home', color: 'clay' })

    await expect(
      updateAccount(db, me, chosen.id, { icon: 'dragon' as IconName }),
    ).rejects.toMatchObject({ code: 'INVALID' })
    await expect(
      updateAccount(db, me, chosen.id, { color: 'red' as ColorName }),
    ).rejects.toMatchObject({ code: 'INVALID' })
    await expect(
      updateAccount(db, other, chosen.id, { color: 'plum' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('gives accounts from before R-27 the default look in the migration', async () => {
    // Private debt came later (MON-71), so no such account went through it.
    for (const type of ACCOUNT_TYPES.filter((t) => t !== 'private_debt'))
      for (const currency of CURRENCIES)
        await createAccount(db, me, {
          name: `${type} ${currency}`,
          type,
          currency,
          openedOn: '2026-01-01',
        })
    const look = async () =>
      Object.fromEntries(
        (await listAccounts(db, me)).map((a) => [a.name, [a.icon, a.color]]),
      )
    const defaults = await look()
    expect(defaults['checking CZK']).toEqual(['wallet', 'ochre'])
    expect(defaults['checking EUR']).toEqual(['euro', 'plum'])
    // The state right after the columns are added: every row has their defaults.
    await db.run(sql`update money_account set icon = 'wallet', color = 'ochre'`)
    const file = await readFile('drizzle/0004_account_look.sql', 'utf8')
    await db.run(sql.raw(file.split('--> statement-breakpoint')[2]))
    expect(await look()).toEqual(defaults)
  })

  it('takes monthly values only for investment accounts, one per month', async () => {
    const fund = await createAccount(db, me, {
      name: 'Fond',
      type: 'managed_fund',
      currency: 'CZK',
      openedOn: '2026-01-01',
    })
    await setMonthValue(db, me, {
      accountId: fund.id,
      month: '2026-10',
      valueMinor: 1_000_000,
    })
    const updated = await setMonthValue(db, me, {
      accountId: fund.id,
      month: '2026-10',
      valueMinor: 1_050_000,
    })
    expect(updated.valueMinor).toBe(1_050_000)
    await expect(
      setMonthValue(db, me, {
        accountId: (await checking()).id,
        month: '2026-10',
        valueMinor: 1,
      }),
    ).rejects.toThrow('investment')
    await expect(
      setMonthValue(db, other, {
        accountId: fund.id,
        month: '2026-10',
        valueMinor: 1,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})

describe('how often accounts are used (MON-76)', () => {
  it("counts the days asked for, both sides of a transfer, and only the user's own", async () => {
    const bank = await checking()
    const euros = await checking(me, 'EUR')
    const food = await createCategory(db, me, {
      name: 'Jídlo',
      kind: 'expense',
    })
    const spend = (date: string) =>
      createTransaction(db, me, id(), {
        kind: 'expense',
        date,
        accountId: bank.id,
        amountMinor: 100,
        categoryId: food.id,
      })
    for (const date of ['2026-08-31', '2026-09-01', '2026-11-30', '2026-12-01'])
      await spend(date)
    await createTransaction(db, me, id(), {
      kind: 'transfer',
      date: '2026-10-05',
      accountId: bank.id,
      amountMinor: 2500,
      toAccountId: euros.id,
      toAmountMinor: 100,
    })
    const range = { from: '2026-09-01', to: '2026-11-30' }
    expect(await countByAccount(db, me, range)).toEqual(
      new Map([
        [bank.id, 3],
        [euros.id, 1],
      ]),
    )
    expect(await countByAccount(db, other, range)).toEqual(new Map())
  })
})

describe('subcategories (ADR 0014)', () => {
  const add = (
    name: string,
    parentId?: string,
    { userId = me, kind = 'expense' as 'expense' | 'income' } = {},
  ) => createCategory(db, userId, { kind, name, parentId })
  const spend = async (categoryId: string) => {
    const account = await checking()
    return {
      kind: 'expense' as const,
      date: '2026-11-26',
      accountId: account.id,
      amountMinor: 100,
      categoryId,
    }
  }
  const listed = async (categoryId: string) =>
    (await listCategories(db, me)).find((c) => c.id === categoryId)!
  const INVALID = { code: 'INVALID' }

  it('go one level deep, under a main category of the same user and kind', async () => {
    const food = await add('Jídlo')
    const lunch = await add('Obědy', food.id)
    expect(lunch.parentId).toBe(food.id)
    expect(await listed(lunch.id)).toMatchObject({
      name: 'Obědy',
      fullName: 'Jídlo · Obědy',
    })
    expect((await listed(food.id)).fullName).toBe('Jídlo')

    const pay = await add('Mzda', undefined, { kind: 'income' })
    const theirs = await add('Jídlo', undefined, { userId: other })
    await expect(add('Hlouběji', lunch.id)).rejects.toMatchObject(INVALID)
    await expect(add('Jiný druh', pay.id)).rejects.toMatchObject(INVALID)
    await expect(add('Cizí', theirs.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(add('Neznámá', id())).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    expect(await listCategories(db, me)).toHaveLength(3)
  })

  it('move under another main category, and become main ones, with the same checks', async () => {
    const food = await add('Jídlo')
    const fun = await add('Zábava')
    const coffee = await add('Káva', food.id)
    const entry = await spend(coffee.id)
    const txId = id()
    await createTransaction(db, me, txId, entry)
    const move = (categoryId: string, parentId: string | null) =>
      updateCategory(db, me, categoryId, { parentId })

    expect((await move(coffee.id, fun.id)).parentId).toBe(fun.id)
    expect((await listTransactions(db, me))[0].categoryId).toBe(coffee.id)
    expect((await move(coffee.id, null)).parentId).toBeNull()

    await move(coffee.id, food.id)
    const pay = await add('Mzda', undefined, { kind: 'income' })
    const theirs = await add('Jejich', undefined, { userId: other })
    await expect(move(food.id, fun.id)).rejects.toMatchObject(INVALID)
    await expect(move(fun.id, coffee.id)).rejects.toMatchObject(INVALID)
    await expect(move(fun.id, fun.id)).rejects.toMatchObject(INVALID)
    await expect(move(fun.id, pay.id)).rejects.toMatchObject(INVALID)
    await expect(move(fun.id, theirs.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
    await expect(
      updateCategory(db, other, coffee.id, { parentId: null }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('never get two levels when two moves start at once', async () => {
    const a = await add('A')
    const b = await add('B')
    const results = await Promise.allSettled([
      updateCategory(db, me, a.id, { parentId: b.id }),
      updateCategory(db, me, b.id, { parentId: a.id }),
    ])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    const under = (await listCategories(db, me)).filter((c) => c.parentId)
    expect(under).toHaveLength(1)
  })

  it('may share a name under different main categories, not under one', async () => {
    const food = await add('Jídlo')
    const car = await add('Auto')
    const foodRest = await add('Ostatní', food.id)
    await add('Ostatní', car.id)
    const main = await add('Ostatní')
    const conflict = { code: 'CONFLICT' }
    await expect(add('OSTATNÍ', food.id)).rejects.toMatchObject(conflict)
    await expect(add('ostatní')).rejects.toMatchObject(conflict)
    await expect(
      updateCategory(db, me, main.id, { parentId: car.id }),
    ).rejects.toMatchObject(conflict)
    await expect(
      updateCategory(db, me, foodRest.id, { parentId: null }),
    ).rejects.toMatchObject(conflict)
  })

  it('are archived and restored with their main category', async () => {
    const car = await add('Auto')
    const fuel = await add('Benzín', car.id)
    const wash = await add('Mytí', car.id)
    const entry = await spend(fuel.id)
    const txId = id()
    await createTransaction(db, me, txId, entry)
    await updateCategory(db, me, wash.id, { archived: true })
    await updateCategory(db, me, car.id, { archived: true })
    expect(await listed(fuel.id)).toMatchObject({
      archived: true,
      ownArchived: false,
    })

    await expect(createTransaction(db, me, id(), entry)).rejects.toThrow(
      'archived',
    )
    // An old entry can still be corrected.
    await updateTransaction(db, me, txId, { ...entry, amountMinor: 200 })
    await expect(add('Pneumatiky', car.id)).rejects.toMatchObject(INVALID)
    await expect(
      updateCategory(db, me, wash.id, { archived: false }),
    ).rejects.toMatchObject(INVALID)
    // Staying where it is, a name can change.
    await updateCategory(db, me, fuel.id, { name: 'Nafta', parentId: car.id })

    await updateCategory(db, me, car.id, { archived: false })
    expect((await listed(fuel.id)).archived).toBe(false)
    expect((await listed(wash.id)).archived).toBe(true)
    await createTransaction(db, me, id(), entry)
  })

  it('leave out of an archived main category by becoming main or moving', async () => {
    const car = await add('Auto')
    const fuel = await add('Benzín', car.id)
    await updateCategory(db, me, car.id, { archived: true })
    await updateCategory(db, me, fuel.id, { parentId: null })
    expect((await listed(fuel.id)).archived).toBe(false)
  })
})

describe('the day a month starts on (R-31)', () => {
  it("is the calendar month until chosen, and each user's own", async () => {
    expect((await getSettings(db, me)).monthStart).toBe(1)
    await setMonthStart(db, me, 8)
    await setMonthStart(db, me, 31)
    expect((await getSettings(db, me)).monthStart).toBe(31)
    expect((await getSettings(db, other)).monthStart).toBe(1)
  })

  it('refuses a day not every month has', async () => {
    for (const bad of [0, 29, 30, 32, 2.5, '8' as unknown as number])
      await expect(setMonthStart(db, me, bad)).rejects.toMatchObject({
        code: 'INVALID',
      })
    expect((await getSettings(db, me)).monthStart).toBe(1)
  })
})

describe('closing the values reminder (R-9)', () => {
  it("is kept for the user's own account, leaves the rest alone, and can be undone", async () => {
    await setMonthStart(db, me, 8)
    await setRemindersClosedFor(db, me, '2026-11')
    expect(await getSettings(db, me)).toMatchObject({
      monthStart: 8,
      remindersClosedFor: '2026-11',
    })
    expect((await getSettings(db, other)).remindersClosedFor).toBeNull()
    await setRemindersClosedFor(db, me, null)
    expect((await getSettings(db, me)).remindersClosedFor).toBeNull()
  })

  it('refuses what is not a month', async () => {
    await expect(
      setRemindersClosedFor(db, me, '2026-13'),
    ).rejects.toMatchObject({ code: 'INVALID' })
  })
})

describe('the language and its number format (R-25, MON-112)', () => {
  it("is empty until chosen, each user's own, and leaves the rest alone", async () => {
    expect((await getSettings(db, me)).language).toBeNull()
    await setMonthStart(db, me, 8)
    await setLanguage(db, me, 'cs')
    await setLanguage(db, me, 'en')
    await setNumberFormat(db, me, 'comma')
    expect(await getSettings(db, me)).toEqual({
      monthStart: 8,
      displayCurrency: 'CZK',
      language: 'en',
      numberFormat: 'comma',
      remindersClosedFor: null,
      includeArchived: false,
    })
    expect((await getSettings(db, other)).language).toBeNull()
  })

  it('refuses a language or number format the app does not have', async () => {
    await expect(setLanguage(db, me, 'de' as 'cs')).rejects.toMatchObject({
      code: 'INVALID',
    })
    await expect(
      setNumberFormat(db, me, 'dot' as 'comma'),
    ).rejects.toMatchObject({ code: 'INVALID' })
    expect((await getSettings(db, me)).language).toBeNull()
  })
})

describe('the everyday setting (ADR 0020)', () => {
  it('is empty until chosen, saved per account, and never another user’s', async () => {
    const savings = await createAccount(db, me, {
      name: 'Rezerva',
      type: 'savings',
      currency: 'CZK',
      openedOn: '2026-01-01',
    })
    const stored = async () => (await findAccount(db, me, savings.id)).everyday
    expect(await stored()).toBeNull()
    await updateAccount(db, me, savings.id, { everyday: true })
    await updateAccount(db, me, savings.id, { name: 'Peníze stranou' })
    expect(await stored()).toBe(true)
    await expect(
      updateAccount(db, other, savings.id, { everyday: false }),
    ).rejects.toThrow('not found')
    await updateAccount(db, me, savings.id, { everyday: null })
    expect(await stored()).toBeNull()
  })
})

describe('counting archived accounts (MON-68)', () => {
  it("is off until chosen, each user's own, and leaves the rest alone", async () => {
    expect((await getSettings(db, me)).includeArchived).toBe(false)
    await setMonthStart(db, me, 8)
    await setIncludeArchived(db, me, true)
    expect(await getSettings(db, me)).toMatchObject({
      monthStart: 8,
      includeArchived: true,
    })
    expect((await getSettings(db, other)).includeArchived).toBe(false)
    await setIncludeArchived(db, me, false)
    expect((await getSettings(db, me)).includeArchived).toBe(false)
    await expect(
      setIncludeArchived(db, me, 'yes' as never),
    ).rejects.toMatchObject({ code: 'INVALID' })
  })
})

describe('the currency totals are shown in (R-23)', () => {
  it("is crowns until chosen, each user's own, and apart from the month", async () => {
    expect(await getSettings(db, me)).toEqual({
      monthStart: 1,
      displayCurrency: 'CZK',
      language: null,
      numberFormat: null,
      remindersClosedFor: null,
      includeArchived: false,
    })
    await setMonthStart(db, me, 8)
    await setDisplayCurrency(db, me, 'EUR')
    await setDisplayCurrency(db, me, 'USD')
    expect(await getSettings(db, me)).toEqual({
      monthStart: 8,
      displayCurrency: 'USD',
      language: null,
      numberFormat: null,
      remindersClosedFor: null,
      includeArchived: false,
    })
    expect((await getSettings(db, other)).displayCurrency).toBe('CZK')
  })

  it('refuses a currency the app does not know', async () => {
    await expect(
      setDisplayCurrency(db, me, 'GBP' as never),
    ).rejects.toMatchObject({ code: 'INVALID' })
  })
})

describe('entries that waited on a device (ADR 0012)', () => {
  const entry = async (userId = me) => {
    const account = await checking(userId)
    const food = await createCategory(db, userId, {
      kind: 'expense',
      name: 'Jídlo',
    })
    return {
      account,
      input: {
        kind: 'expense' as const,
        date: '2026-12-20',
        accountId: account.id,
        amountMinor: 12_900,
        categoryId: food.id,
      },
    }
  }
  const saved = async (userId = me) =>
    (await listTransactions(db, userId)).map((tx) => tx.amountMinor)

  it('records an entry once, however many times it arrives', async () => {
    const { input } = await entry()
    const txId = id()
    await receiveTransaction(db, me, txId, input, { revised: false })
    await receiveTransaction(db, me, txId, input, { revised: false })
    expect(await saved()).toEqual([12_900])
  })

  it('keeps a later edit when the unchanged entry arrives again', async () => {
    const { input } = await entry()
    const txId = id()
    await receiveTransaction(db, me, txId, input, { revised: false })
    await updateTransaction(db, me, txId, { ...input, amountMinor: 15_000 })
    await receiveTransaction(db, me, txId, input, { revised: false })
    expect(await saved()).toEqual([15_000])
  })

  it('takes the version changed on the device, whether or not the first one arrived', async () => {
    const { input } = await entry()
    const [arrived, lost] = [id(), id()]
    await receiveTransaction(db, me, arrived, input, { revised: false })
    const changed = { ...input, amountMinor: 20_000 }
    for (const txId of [arrived, lost])
      await receiveTransaction(db, me, txId, changed, { revised: true })
    expect(await saved()).toEqual([20_000, 20_000])
  })

  it('applies the same checks as online entry', async () => {
    const { account, input } = await entry()
    await updateAccount(db, me, account.id, { archived: true })
    await expect(
      receiveTransaction(db, me, id(), input, { revised: false }),
    ).rejects.toThrow('archived')
    expect(await saved()).toEqual([])
  })

  it("neither changes nor deletes another user's entry", async () => {
    const theirs = await entry(other)
    const mine = await entry()
    const txId = id()
    await createTransaction(db, other, txId, theirs.input)
    for (const revised of [true, false])
      await expect(
        receiveTransaction(db, me, txId, mine.input, { revised }),
      ).rejects.toMatchObject({ code: 'CONFLICT' })
    await withdrawTransaction(db, me, txId)
    expect(await saved(other)).toEqual([12_900])
  })

  it('takes an entry back, and accepts one that never arrived', async () => {
    const { input } = await entry()
    const txId = id()
    await receiveTransaction(db, me, txId, input, { revised: false })
    await withdrawTransaction(db, me, txId)
    await withdrawTransaction(db, me, txId)
    expect(await saved()).toEqual([])
  })
})

describe('category colours (ADR 0019)', () => {
  const add = (
    name: string,
    icon: IconName,
    parentId?: string,
    color?: ColorName | null,
  ) => createCategory(db, me, { kind: 'expense', name, icon, parentId, color })
  const shown = async () =>
    Object.fromEntries(
      (await listCategories(db, me)).map((c) => [c.name, c.color]),
    )

  it('takes the icon’s colour, or the main category’s, until one is chosen', async () => {
    const food = await add('Jídlo', 'cart')
    await add('Oběd', 'cutlery', food.id)
    await add('Káva', 'cup', food.id, 'rose')
    expect(await shown()).toEqual({ Jídlo: 'sage', Oběd: 'sage', Káva: 'rose' })

    // Follows a new icon, and then a chosen colour.
    await updateCategory(db, me, food.id, { icon: 'cup' })
    expect(await shown()).toMatchObject({ Jídlo: 'ochre', Oběd: 'ochre' })
    await updateCategory(db, me, food.id, { color: 'teal' })
    await updateCategory(db, me, food.id, { icon: 'cart' })
    expect(await shown()).toEqual({ Jídlo: 'teal', Oběd: 'teal', Káva: 'rose' })
  })

  it('follows a move, unless the category has a colour of its own', async () => {
    const food = await add('Jídlo', 'cart', undefined, 'teal')
    const fun = await add('Zábava', 'ticket', undefined, 'sky')
    const lunch = await add('Oběd', 'cutlery', food.id)
    const coffee = await add('Káva', 'cup', food.id, 'rose')
    for (const { id } of [lunch, coffee])
      await updateCategory(db, me, id, { parentId: fun.id })
    expect(await shown()).toMatchObject({ Oběd: 'sky', Káva: 'rose' })

    // Back to the main category's, and as a main one to its icon's.
    await updateCategory(db, me, coffee.id, { color: null })
    await updateCategory(db, me, lunch.id, { parentId: null })
    expect(await shown()).toMatchObject({ Oběd: 'ochre', Káva: 'sky' })
  })

  it('refuses a colour outside the set and another user’s category', async () => {
    const red = 'red' as ColorName
    await expect(add('X', 'tag', undefined, red)).rejects.toMatchObject({
      code: 'INVALID',
    })
    const food = await add('Jídlo', 'cart')
    await expect(
      updateCategory(db, me, food.id, { color: red }),
    ).rejects.toMatchObject({ code: 'INVALID' })
    await expect(
      updateCategory(db, other, food.id, { color: 'sky' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('keeps today’s colour of every existing category in the migration', async () => {
    const main = await add('Hlavní', 'home')
    // The bus came after the migration, which therefore does not know its colour.
    const colorsThen = Object.fromEntries(
      Object.entries(ICON_COLORS).filter(([icon]) => icon !== 'bus'),
    )
    for (const icon of ICONS)
      if (icon in colorsThen) await add(icon, icon, main.id)
    const file = await readFile('drizzle/0017_category_color.sql', 'utf8')
    await db.run(sql.raw(file.split('--> statement-breakpoint')[1]))
    expect(await shown()).toEqual({ Hlavní: 'terra', ...colorsThen })
    const stored = (await listCategories(db, me)).find((c) => c.id === main.id)
    expect(stored!.ownColor).toBeNull()
  })
})
