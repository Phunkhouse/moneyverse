import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import { recurring } from '../db/schema.ts'
import { createTestDb, createTestUser } from '../test/database.ts'
import {
  createAccount,
  createCategory,
  createTransaction,
  deleteTransaction,
  listTransactions,
  updateAccount,
} from './ledger.ts'
import { timeInPrague } from './calendar.ts'
import {
  confirmAutomatic,
  confirmRecurring,
  createRecurring,
  dueDayIn,
  isEveryMonths,
  listRecurring,
  listRecurringMonths,
  nextDueOn,
  occurrencesOf,
  recurringTotals,
  setRecurringEnded,
  skipRecurring,
  toRecurringInput,
  unskipRecurring,
  updateRecurring,
  type RecurringInput,
} from './recurring.ts'
import { toInput } from './usage.ts'

// Invented data only (public repository).
const TODAY = '2026-11-26'

describe('dueDayIn', () => {
  const schedule = (startsOn: string, everyMonths: number) => ({
    startsOn,
    everyMonths,
  })

  it('is due on its day, and on the last one of a shorter month', () => {
    const monthly = schedule('2026-01-31', 1)
    expect(dueDayIn(monthly, '2026-01')).toBe('2026-01-31')
    expect(dueDayIn(monthly, '2026-02')).toBe('2026-02-28')
    expect(dueDayIn(monthly, '2026-04')).toBe('2026-04-30')
    expect(dueDayIn(monthly, '2028-02')).toBe('2028-02-29')
    expect(dueDayIn(monthly, '2026-12')).toBe('2026-12-31')
  })

  it('counts its months from the first one, over the year too', () => {
    const quarterly = schedule('2026-11-10', 3)
    expect(dueDayIn(quarterly, '2026-10')).toBeNull()
    expect(dueDayIn(quarterly, '2026-12')).toBeNull()
    expect(dueDayIn(quarterly, '2027-02')).toBe('2027-02-10')
    expect(dueDayIn(schedule('2026-11-10', 12), '2027-11')).toBe('2027-11-10')
    expect(dueDayIn(schedule('2026-11-10', 6), '2027-11')).toBe('2027-11-10')
  })
})

describe('a custom cadence (MON-96)', () => {
  const due = (startsOn: string, everyMonths: number, months: string[]) =>
    months.map((month) => dueDayIn({ startsOn, everyMonths }, month))

  it('is due every 2 months, from the 31st on the last day of a shorter one', () => {
    expect(
      due('2026-12-31', 2, ['2027-01', '2027-02', '2027-03', '2027-04']),
    ).toEqual([null, '2027-02-28', null, '2027-04-30'])
    expect(due('2026-12-31', 2, ['2027-08'])).toEqual(['2027-08-31'])
  })

  it('is due every 2 years, from 29 February on the 28th unless the year has it', () => {
    expect(
      due('2028-02-29', 24, ['2029-02', '2030-02', '2030-03', '2032-02']),
    ).toEqual([null, '2030-02-28', null, '2032-02-29'])
  })

  it('takes whole months up to 10 years', () => {
    expect([1, 2, 24, 120].every(isEveryMonths)).toBe(true)
    expect(
      [0, -1, 1.5, 121, NaN, Infinity, '2', null].some(isEveryMonths),
    ).toBe(false)
  })

  it('finds the next due day past the end of the calendar', () => {
    const payment = { id: 'p', startsOn: '2026-10-31', everyMonths: 120 }
    const month = (month: string, transactionId: string | null) => ({
      recurringId: 'p',
      month,
      dueOn: `${month}-31`,
      transactionId,
    })
    const recorded = new Set(['t'])
    expect(nextDueOn(payment, [], recorded)).toBe('2026-10-31')
    expect(nextDueOn(payment, [month('2026-10', 't')], recorded)).toBe(
      '2036-10-31',
    )
    expect(nextDueOn(payment, [month('2026-10', null)], recorded)).toBe(
      '2036-10-31',
    )
    // Its transaction was deleted, or the decision is another payment's.
    expect(nextDueOn(payment, [month('2026-10', 'gone')], recorded)).toBe(
      '2026-10-31',
    )
    expect(
      nextDueOn({ ...payment, id: 'q' }, [month('2026-10', 't')], recorded),
    ).toBe('2026-10-31')
  })
})

describe('recurringTotals', () => {
  const item = (
    kind: 'expense' | 'income' | 'transfer',
    czk: number | null,
    state: 'due' | 'skipped' = 'due',
  ) => ({ kind, state, czk, estimated: false })

  it('adds payments and transfers, leaves skipped ones out and reports a missing rate', () => {
    const items = [
      item('expense', 499_00),
      item('transfer', 7_500_00),
      item('income', 80_000_00),
      item('expense', 990_00, 'skipped'),
    ]
    expect(recurringTotals(items)).toEqual({
      outCzk: 7_999_00,
      incomeCzk: 80_000_00,
      estimated: false,
      missingRate: false,
    })
    expect(recurringTotals([...items, item('expense', null)])).toMatchObject({
      outCzk: 7_999_00,
      missingRate: true,
    })
  })
})

describe('recurring payments in the database', () => {
  let db: Db
  let cleanup: () => Promise<void>
  let me: string
  let bank: string
  let savings: string
  let euro: string
  let bills: string

  beforeEach(async () => {
    ;({ db, cleanup } = await createTestDb())
    me = await createTestUser(db, 'Já')
    const account = async (
      name: string,
      type: 'checking' | 'savings',
      currency: 'CZK' | 'EUR',
    ) =>
      (
        await createAccount(db, me, {
          name,
          type,
          currency,
          openedOn: '2026-01-01',
        })
      ).id
    bank = await account('Běžný účet', 'checking', 'CZK')
    savings = await account('Spoření', 'savings', 'CZK')
    euro = await account('Eura', 'savings', 'EUR')
    bills = (await createCategory(db, me, { kind: 'expense', name: 'Služby' }))
      .id
  })
  afterEach(() => cleanup())

  const phone = (change: Partial<RecurringInput> = {}): RecurringInput => ({
    everyMonths: 1,
    entry: {
      kind: 'expense',
      date: '2026-10-20',
      accountId: bank,
      categoryId: bills,
      amountMinor: 499_00,
      what: 'Telefon',
    },
    ...change,
  })
  const create = (input = phone(), id: string = crypto.randomUUID()) =>
    createRecurring(db, me, id, input)
  const states = async (to = '2026-12', today = TODAY, time = '10:00') => {
    const [payments, decisions, transactions] = await Promise.all([
      listRecurring(db, me),
      listRecurringMonths(db, me),
      listTransactions(db, me),
    ])
    return occurrencesOf(
      payments,
      decisions,
      new Set(transactions.map((t) => t.id)),
      { today, time, to },
    ).map(
      (o) =>
        `${o.dueOn} ${o.state}${o.automaticAt ? ` at ${o.automaticAt}` : ''}`,
    )
  }

  it('records nothing until it is confirmed, however late (AC-11)', async () => {
    await create()
    expect(await states()).toEqual([
      '2026-10-20 due',
      '2026-11-20 due',
      '2026-12-20 planned',
    ])
    expect(await listTransactions(db, me)).toEqual([])
  })

  it('confirms a month once, also when both confirmations arrive together', async () => {
    const { id } = await create()
    // A local file refuses the second writer where Turso makes it wait; neither records it twice.
    await Promise.allSettled([
      confirmRecurring(db, me, id, '2026-11', TODAY),
      confirmRecurring(db, me, id, '2026-11', TODAY),
    ])
    const one = await confirmRecurring(db, me, id, '2026-11', TODAY)
    const again = await confirmRecurring(db, me, id, '2026-11', TODAY, {
      amountMinor: 1,
    })
    expect(again).toMatchObject({ id: one.id, amountMinor: 499_00 })
    expect(await listTransactions(db, me)).toHaveLength(1)
    expect(one).toMatchObject({
      kind: 'expense',
      date: '2026-11-20',
      accountId: bank,
      categoryId: bills,
      what: 'Telefon',
    })
    expect(await states()).toEqual([
      '2026-10-20 due',
      '2026-11-20 confirmed',
      '2026-12-20 planned',
    ])
  })

  it('keeps a custom cadence through confirming, skipping and editing', async () => {
    const { id } = await create(phone({ everyMonths: 2 }))
    await confirmRecurring(db, me, id, '2026-10', TODAY)
    await expect(
      confirmRecurring(db, me, id, '2026-11', TODAY),
    ).rejects.toMatchObject({ code: 'INVALID' })
    await skipRecurring(db, me, id, '2026-12')
    expect(await states('2027-04')).toEqual([
      '2026-10-20 confirmed',
      '2026-12-20 skipped',
      '2027-02-20 planned',
      '2027-04-20 planned',
    ])
    const next = phone({ everyMonths: 24 })
    await updateRecurring(db, me, id, {
      ...next,
      entry: { ...next.entry, date: '2027-02-20' },
    })
    expect(await states('2029-02')).toEqual([
      '2026-10-20 confirmed',
      '2026-12-20 skipped',
      '2027-02-20 planned',
      '2029-02-20 planned',
    ])
  })

  it('takes another amount and day for one month only', async () => {
    const { id } = await create()
    const paid = await confirmRecurring(db, me, id, '2026-11', TODAY, {
      amountMinor: 612_50,
      date: '2026-11-23',
    })
    expect(paid).toMatchObject({ amountMinor: 612_50, date: '2026-11-23' })
    expect(await confirmRecurring(db, me, id, '2026-10', TODAY)).toMatchObject({
      amountMinor: 499_00,
      date: '2026-10-20',
    })
    await expect(
      confirmRecurring(db, me, id, '2026-11', TODAY, { amountMinor: 0 }),
    ).resolves.toMatchObject({ amountMinor: 612_50 })
  })

  it('refuses a month ahead, one it is not due in, a day ahead and a bad amount', async () => {
    const { id } = await create(phone({ everyMonths: 3 }))
    for (const [month, changes] of [
      ['2027-01', {}],
      ['2026-11', {}],
      ['2026-10', { date: '2026-11-27' }],
      ['2026-10', { amountMinor: 0 }],
      ['2026-10', { amountMinor: 1.5 }],
    ] as const) {
      await expect(
        confirmRecurring(db, me, id, month, TODAY, changes),
      ).rejects.toMatchObject({ code: 'INVALID' })
    }
    expect(await listTransactions(db, me)).toEqual([])
    expect(await listRecurringMonths(db, me)).toEqual([])
  })

  it('is unconfirmed again once its transaction is deleted, and Undo confirms it', async () => {
    const { id } = await create()
    const paid = await confirmRecurring(db, me, id, '2026-11', TODAY)
    await deleteTransaction(db, me, paid.id)
    expect(await states()).toContain('2026-11-20 due')
    await createTransaction(db, me, paid.id, toInput(paid))
    expect(await states()).toContain('2026-11-20 confirmed')
    // Confirmed anew after a deletion, it takes the same id, so a late Undo adds nothing.
    await deleteTransaction(db, me, paid.id)
    expect((await confirmRecurring(db, me, id, '2026-11', TODAY)).id).toBe(
      paid.id,
    )
    await createTransaction(db, me, paid.id, toInput(paid))
    expect(await listTransactions(db, me)).toHaveLength(1)
  })

  it('skips one month, also ahead, and takes it back (R-30)', async () => {
    const { id } = await create()
    await skipRecurring(db, me, id, '2026-11')
    await skipRecurring(db, me, id, '2026-11')
    await skipRecurring(db, me, id, '2026-12')
    expect(await states('2027-01')).toEqual([
      '2026-10-20 due',
      '2026-11-20 skipped',
      '2026-12-20 skipped',
      '2027-01-20 planned',
    ])
    await expect(
      confirmRecurring(db, me, id, '2026-11', TODAY),
    ).rejects.toMatchObject({ code: 'CONFLICT' })
    await unskipRecurring(db, me, id, '2026-11')
    await confirmRecurring(db, me, id, '2026-11', TODAY)
    await expect(skipRecurring(db, me, id, '2026-11')).rejects.toMatchObject({
      code: 'CONFLICT',
    })
    // Taking a skip back never removes a confirmation.
    await unskipRecurring(db, me, id, '2026-11')
    expect(await states()).toContain('2026-11-20 confirmed')
  })

  it('changes what is to come and keeps what was decided', async () => {
    const before = await create()
    await confirmRecurring(db, me, before.id, '2026-10', TODAY)
    const changed = phone({ everyMonths: 3 })
    await updateRecurring(db, me, before.id, {
      ...changed,
      entry: { ...changed.entry, date: '2026-11-05', amountMinor: 550_00 },
    })
    expect(await states('2027-02')).toEqual([
      '2026-10-20 confirmed',
      '2026-11-05 due',
      '2027-02-05 planned',
    ])
    expect((await listTransactions(db, me))[0].amountMinor).toBe(499_00)
    await updateRecurring(db, me, before.id, toRecurringInput(before))
    expect(await states()).toEqual([
      '2026-10-20 confirmed',
      '2026-11-20 due',
      '2026-12-20 planned',
    ])
  })

  it('keeps the 31st when only the amount changes, though a shorter month is next', async () => {
    const monthEnd = (date: string, amountMinor: number) =>
      phone({ entry: { ...phone().entry, date, amountMinor } })
    const { id } = await create(monthEnd('2026-10-31', 100_00))
    await confirmRecurring(db, me, id, '2026-10', TODAY)
    const input = monthEnd('2026-11-30', 120_00)
    await updateRecurring(db, me, id, input, { keepSchedule: true })
    expect(await states()).toEqual([
      '2026-10-31 confirmed',
      '2026-11-30 planned',
      '2026-12-31 planned',
    ])
    await updateRecurring(
      db,
      me,
      id,
      { ...input, everyMonths: 3 },
      { keepSchedule: true },
    )
    expect(await states('2027-02')).toEqual([
      '2026-10-31 confirmed',
      '2026-11-30 planned',
      '2027-02-28 planned',
    ])
  })

  it('ends without losing its history, and can go on', async () => {
    const { id } = await create()
    await confirmRecurring(db, me, id, '2026-10', TODAY)
    await setRecurringEnded(db, me, id, true)
    expect(await states()).toEqual(['2026-10-20 confirmed'])
    await expect(
      confirmRecurring(db, me, id, '2026-11', TODAY),
    ).rejects.toMatchObject({ code: 'INVALID' })
    await setRecurringEnded(db, me, id, false)
    expect(await states()).toContain('2026-11-20 due')
  })

  it('moves a transfer, with both amounts across currencies', async () => {
    const transfer = (toAccountId: string, toAmountMinor?: number) =>
      phone({
        entry: {
          kind: 'transfer',
          date: '2026-11-20',
          accountId: bank,
          toAccountId,
          amountMinor: 7_500_00,
          toAmountMinor,
          what: 'Spoření',
        },
      })
    const same = await create(transfer(savings))
    expect(
      await confirmRecurring(db, me, same.id, '2026-11', TODAY, {
        amountMinor: 8_000_00,
      }),
    ).toMatchObject({ amountMinor: 8_000_00, toAmountMinor: 8_000_00 })
    await expect(create(transfer(euro))).rejects.toMatchObject({
      code: 'INVALID',
    })
    const across = await create(transfer(euro, 300_00))
    expect(
      await confirmRecurring(db, me, across.id, '2026-11', TODAY, {
        toAmountMinor: 305_12,
      }),
    ).toMatchObject({ amountMinor: 7_500_00, toAmountMinor: 305_12 })
  })

  it('refuses a payment without a name, with another cadence or an archived account', async () => {
    const unnamed = phone()
    await expect(
      create({ ...unnamed, entry: { ...unnamed.entry, what: ' ' } }),
    ).rejects.toMatchObject({ code: 'INVALID' })
    for (const everyMonths of [0, -1, 1.5, 121])
      await expect(create(phone({ everyMonths }))).rejects.toMatchObject({
        code: 'INVALID',
      })
    const { id } = await create()
    await updateAccount(db, me, bank, { archived: true })
    await expect(
      confirmRecurring(db, me, id, '2026-11', TODAY),
    ).rejects.toMatchObject({ code: 'INVALID' })
    expect(await listRecurringMonths(db, me)).toEqual([])
  })

  describe('confirmed automatically', () => {
    const automatic = (date: string, from = TODAY, at = '12:00') =>
      phone({
        automatic: { at, from },
        entry: { ...phone().entry, date } as RecurringInput['entry'],
      })
    const pass = (today: string, time: string) =>
      confirmAutomatic(db, me, { today, time })

    it('is recorded on its day once the time has come, and only once', async () => {
      await create(automatic('2026-11-26'))
      expect(await states()).toEqual([
        '2026-11-26 due at 12:00',
        '2026-12-26 planned at 12:00',
      ])
      expect(await pass(TODAY, '11:59')).toEqual({
        changed: false,
        next: '12:00',
      })
      expect(await listTransactions(db, me)).toEqual([])

      // Two screens that load together record one.
      // A local file refuses the second writer where Turso makes it wait.
      await Promise.allSettled([pass(TODAY, '12:00'), pass(TODAY, '12:00')])
      await pass(TODAY, '12:00')
      expect(await pass(TODAY, '18:00')).toEqual({ changed: false, next: null })
      expect(await listTransactions(db, me)).toMatchObject([
        { date: '2026-11-26', amountMinor: 499_00, what: 'Telefon' },
      ])
      expect(await states()).toEqual([
        '2026-11-26 confirmed',
        '2026-12-26 planned at 12:00',
      ])
    })

    it('is recorded for every month nobody looked, each on its own day', async () => {
      await create(automatic('2026-11-30'))
      await pass('2027-02-28', '11:00')
      expect(
        (await listTransactions(db, me)).map((t) => t.date).sort(),
      ).toEqual(['2026-11-30', '2026-12-30', '2027-01-30'])
      expect(await states('2027-02', '2027-02-28', '11:00')).toContain(
        '2027-02-28 due at 12:00',
      )
    })

    it('leaves older months, skipped ones and deleted ones to a tap', async () => {
      const { id } = await create(automatic('2026-10-20'))
      await skipRecurring(db, me, id, '2026-12')
      await pass('2027-01-20', '12:00')
      const [january, ...others] = await listTransactions(db, me)
      expect(january.date).toBe('2027-01-20')
      expect(others).toEqual([])

      await deleteTransaction(db, me, january.id)
      expect(await pass('2027-01-20', '12:30')).toEqual({
        changed: false,
        next: null,
      })
      expect(await states('2027-01', '2027-01-20', '12:30')).toEqual([
        '2026-10-20 due',
        '2026-11-20 due',
        '2026-12-20 skipped',
        '2027-01-20 due',
      ])
      await confirmRecurring(db, me, id, '2027-01', '2027-01-20')
      expect(await listTransactions(db, me)).toHaveLength(1)
    })

    it('can be confirmed by hand before its time', async () => {
      const { id } = await create(automatic('2026-11-26'))
      await confirmRecurring(db, me, id, '2026-11', TODAY, {
        amountMinor: 520_00,
      })
      await pass(TODAY, '12:00')
      expect(await listTransactions(db, me)).toMatchObject([
        { amountMinor: 520_00 },
      ])
    })

    it('waits with an archived account or category, and after it ended', async () => {
      const { id } = await create(automatic('2026-11-26'))
      await setRecurringEnded(db, me, id, true)
      expect((await pass(TODAY, '12:00')).changed).toBe(false)
      await setRecurringEnded(db, me, id, false)
      await updateAccount(db, me, bank, { archived: true })
      expect((await pass(TODAY, '12:00')).changed).toBe(false)
      expect(await listTransactions(db, me)).toEqual([])
      await updateAccount(db, me, bank, { archived: false })
      expect((await pass(TODAY, '12:00')).changed).toBe(true)
    })

    it('moves a transfer with both amounts, and income', async () => {
      await create({
        everyMonths: 1,
        automatic: { at: '08:30', from: TODAY },
        entry: {
          kind: 'transfer',
          date: TODAY,
          accountId: bank,
          toAccountId: euro,
          amountMinor: 2_500_00,
          toAmountMinor: 100_00,
          what: 'Do eur',
        },
      })
      await pass(TODAY, '08:30')
      expect(await listTransactions(db, me)).toMatchObject([
        { kind: 'transfer', amountMinor: 2_500_00, toAmountMinor: 100_00 },
      ])
    })

    it('keeps the day it became automatic when its time changes, and can be turned off', async () => {
      const { id } = await create(automatic('2026-11-26'))
      const later = (at: string) => automatic('2026-11-26', '2027-03-01', at)
      expect(await updateRecurring(db, me, id, later('18:00'))).toMatchObject({
        automaticAt: '18:00',
        automaticFrom: TODAY,
      })
      expect(await updateRecurring(db, me, id, phone())).toMatchObject({
        automaticAt: null,
        automaticFrom: null,
      })
      expect((await pass('2026-12-31', '23:59')).changed).toBe(false)
      // Turned on again, it starts from that day.
      expect(await updateRecurring(db, me, id, later('18:00'))).toMatchObject({
        automaticFrom: '2027-03-01',
      })
    })

    it('passes over a payment without the day it became automatic', async () => {
      const { id } = await create(automatic('2026-11-26'))
      await create(automatic('2026-11-26'))
      await db
        .update(recurring)
        .set({ automaticFrom: null })
        .where(eq(recurring.id, id))
      expect((await pass(TODAY, '12:00')).changed).toBe(true)
      expect(await listTransactions(db, me)).toHaveLength(1)
    })

    it('refuses a time that is none', async () => {
      for (const at of ['24:00', '9:00', '12:60', 'noon', ''])
        await expect(
          create(automatic('2026-11-26', TODAY, at)),
        ).rejects.toMatchObject({ code: 'INVALID' })
    })

    it("never records another user's payment (AC-12)", async () => {
      await create(automatic('2026-11-26'))
      const other = await createTestUser(db, 'Jiný')
      expect(
        await confirmAutomatic(db, other, { today: TODAY, time: '12:00' }),
      ).toEqual({ changed: false, next: null })
      expect(await listTransactions(db, me)).toEqual([])
    })

    it('goes by Czech time, in summer and winter', () => {
      expect(timeInPrague(new Date('2026-12-01T11:00:00Z'))).toBe('12:00')
      expect(timeInPrague(new Date('2026-07-01T10:00:00Z'))).toBe('12:00')
      expect(timeInPrague(new Date('2026-12-01T23:05:00Z'))).toBe('00:05')
    })
  })

  it("never reaches another user's payments (AC-12)", async () => {
    const other = await createTestUser(db, 'Cizí')
    const { id } = await create()
    const missing = { code: 'NOT_FOUND' }
    for (const attempt of [
      () => confirmRecurring(db, other, id, '2026-11', TODAY),
      () => skipRecurring(db, other, id, '2026-11'),
      () => unskipRecurring(db, other, id, '2026-11'),
      () => setRecurringEnded(db, other, id, true),
      () => updateRecurring(db, other, id, phone()),
      () => createRecurring(db, other, crypto.randomUUID(), phone()),
    ])
      await expect(attempt()).rejects.toMatchObject(missing)
    expect(await listRecurring(db, other)).toEqual([])
    expect(await listTransactions(db, me)).toEqual([])
  })
})
