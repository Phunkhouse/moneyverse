import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Db } from '../db/client.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import {
  byGroup,
  clearOverviewOrder,
  inOverviewOrder,
  saveAccountOrder,
} from './account-order.ts'
import { changeAccount } from './change-type.ts'
import { createAccount, listAccounts, updateAccount } from './ledger.ts'
import { exportLedger, importLedger, parseExportFile } from './transfer-file.ts'
import { CALENDAR_MONTH, type AccountType } from './types.ts'

// Invented names only (public repository).
let db: Db
let cleanup: () => Promise<void>
let me: string
let ids: Record<string, string>

const add = async (name: string, type: AccountType = 'checking', user = me) =>
  (
    await createAccount(db, user, {
      name,
      type,
      currency: 'CZK',
      openedOn: '2026-01-01',
    })
  ).id
const onAccounts = async (user = me) =>
  byGroup(await listAccounts(db, user), (a) => a.type).map((a) => a.name)
const onOverview = async (user = me) =>
  inOverviewOrder(
    byGroup(await listAccounts(db, user), (a) => a.type),
    (a) => a.overviewPosition,
  ).map((a) => a.name)
const order = (list: 'accounts' | 'overview', ...names: string[]) =>
  saveAccountOrder(
    db,
    me,
    list,
    names.map((n) => ids[n]),
  )

beforeEach(async () => {
  ;({ db, cleanup } = await createTestDb())
  me = await createTestUser(db, 'Já')
  ids = {
    Fond: await add('Fond', 'managed_fund'),
    Běžný: await add('Běžný'),
    Karta: await add('Karta', 'credit_card'),
    Hotovost: await add('Hotovost'),
  }
})
afterEach(() => cleanup())

describe('the order of accounts', () => {
  it('is the oldest first in each group until it is changed', async () => {
    expect(await onAccounts()).toEqual(['Běžný', 'Karta', 'Hotovost', 'Fond'])
  })

  it('holds within groups, and a new account goes last in its group', async () => {
    await order('accounts', 'Hotovost', 'Běžný', 'Karta', 'Fond')
    await add('Nový')
    expect(await onAccounts()).toEqual([
      'Hotovost',
      'Běžný',
      'Karta',
      'Nový',
      'Fond',
    ])
  })

  it('is apart for Přehled, across groups, and can be given up', async () => {
    await order('overview', 'Fond', 'Hotovost', 'Karta', 'Běžný')
    await add('Nový')
    expect(await onOverview()).toEqual([
      'Fond',
      'Hotovost',
      'Karta',
      'Běžný',
      'Nový',
    ])
    expect((await onAccounts())[0]).toBe('Běžný')
    await clearOverviewOrder(db, me)
    expect(
      (await listAccounts(db, me)).every((a) => a.overviewPosition === null),
    ).toBe(true)
  })

  it('puts an account the screen did not know yet after the rest', async () => {
    await order('accounts', 'Hotovost', 'Karta')
    expect(await onAccounts()).toEqual(['Hotovost', 'Karta', 'Běžný', 'Fond'])
  })

  it('leaves an archived account its place', async () => {
    await order('accounts', 'Karta', 'Hotovost', 'Běžný')
    await updateAccount(db, me, ids.Karta, { archived: true })
    await order('accounts', 'Hotovost', 'Běžný')
    await updateAccount(db, me, ids.Karta, { archived: false })
    expect((await onAccounts()).slice(0, 3)).toContain('Karta')
  })

  it('puts an account that changes its group last there, not one that stays in it', async () => {
    await order('accounts', 'Hotovost', 'Běžný', 'Karta', 'Fond')
    const change = (id: string, type: AccountType) =>
      changeAccount(
        db,
        me,
        id,
        type,
        { name: 'Změněný' },
        { today: '2026-04-20', monthStart: CALENDAR_MONTH },
      )
    await change(ids.Hotovost, 'credit_card')
    expect((await onAccounts())[0]).toBe('Změněný')
    await add('Spoření', 'savings')
    await change(ids.Hotovost, 'savings')
    const savings = (await listAccounts(db, me)).find(
      (a) => a.id === ids.Hotovost,
    )
    expect(savings?.position).toBeNull()
  })

  it('refuses another user’s account, a missing one and one listed twice', async () => {
    const other = await createTestUser(db, 'Někdo jiný')
    const theirs = await add('Cizí', 'checking', other)
    for (const wrong of [theirs, crypto.randomUUID()])
      await expect(
        saveAccountOrder(db, me, 'accounts', [ids.Karta, wrong]),
      ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(order('overview', 'Karta', 'Karta')).rejects.toMatchObject({
      code: 'INVALID',
    })
    await order('overview', 'Karta')
    expect((await listAccounts(db, me)).every((a) => a.position === null)).toBe(
      true,
    )
    const [cizi] = await listAccounts(db, other)
    expect([cizi.position, cizi.overviewPosition]).toEqual([null, null])
  })

  it('survives an export and import', async () => {
    await order('accounts', 'Hotovost', 'Běžný', 'Karta', 'Fond')
    await order('overview', 'Fond', 'Karta', 'Hotovost', 'Běžný')
    const next = await createTestUser(db, 'Nový')
    const text = JSON.stringify(await exportLedger(db, me))
    await importLedger(db, next, parseExportFile(text))
    expect(await onAccounts(next)).toEqual(await onAccounts())
    expect(await onOverview(next)).toEqual(await onOverview())
    const broken = JSON.parse(text)
    broken.accounts[0].position = -1
    expect(() => parseExportFile(JSON.stringify(broken))).toThrow(
      'accounts[0].position',
    )
  })
})
