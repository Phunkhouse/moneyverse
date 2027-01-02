'use client'

import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
} from 'react'
import { fullNameOf } from '@/app/_lib/category-choices.ts'
import type { QuickAddData, TransactionItem } from '@/app/_lib/money.ts'
import type {
  EntryLook,
  EntryPayload,
  WaitingEntry,
} from '@/app/_outbox/entry.ts'
import {
  remove as removeWaiting,
  saveChanged,
  saveNew,
} from '@/app/_outbox/outbox.ts'
import { isDay } from '@/server/money/calendar.ts'
import { todayInPrague, type Currency } from '@/ui/format.ts'
import {
  AccountMark,
  AmountField,
  Banner,
  Button,
  ChoiceChips,
  DateField,
  Figure,
  figureEms,
  Keypad,
  Note,
  Segmented,
  TextField,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import {
  deleteTransactionAction,
  updateTransactionAction,
  type UndoOp,
} from './actions.ts'
import {
  applyCalculationKey,
  isCalculation,
  isSign,
  MAX_MINOR,
  minorToAmount,
  resultOf,
  showCalculation,
  SHOWN_SIGNS,
  SIGNS,
  textToMinor,
} from './calculation.ts'
import { CategoryPicker } from './CategoryPicker.tsx'
import styles from './quickadd.module.scss'

type Kind = 'expense' | 'income' | 'transfer'

function addDays(day: string, count: number) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + count)).toISOString().slice(0, 10)
}

/** Minor units as keypad text: 12950 → "129,5", 12900 → "129". */
function minorToText(minor: number) {
  const whole = Math.floor(minor / 100)
  const cents = minor % 100
  if (!cents) return String(whole)
  return `${whole},${String(cents).padStart(2, '0').replace(/0$/, '')}`
}

/** How the toast's Undo reverses what the sheet did. */
export type SheetUndo =
  | UndoOp
  /** A new entry: taken back on the device or, once sent, on the server. */
  | { type: 'withdraw'; id: string }
  /** A waiting entry that was deleted. */
  | { type: 'requeue'; entry: WaitingEntry }

type Props = {
  data: QuickAddData
  /** A saved transaction to change. */
  edit?: TransactionItem
  /** An entry still waiting on this device to change. */
  waiting?: WaitingEntry
  /** The calculator is open: a row of signs over the keypad. */
  calculating: boolean
  /** A sign typed on a computer opens it. */
  onCalculating: () => void
  onSaved: (notice: { message: string; undo?: SheetUndo }) => void
}

/** A saved transaction as the sheet's fields. */
function fieldsOf(item: TransactionItem): EntryPayload {
  return {
    ...item,
    amount: minorToText(item.amountMinor),
    toAmount: item.toAmountMinor ? String(item.toAmountMinor / 100) : null,
  }
}

/** The quick add sheet (W-4): keypad first, then the category; last account and today filled in. */
export function QuickAddForm({
  data,
  edit,
  waiting,
  calculating,
  onCalculating,
  onSaved,
}: Props) {
  const { t, formatMoney, exact, currencySymbol, decimalMark, markThousands } =
    useWords()

  const from = edit ? fieldsOf(edit) : waiting?.payload
  // A saved entry keeps what was archived since; nothing else is offered it (ADR 0005).
  const accounts = [
    ...data.accounts,
    ...(data.archived?.accounts ?? []).filter(
      (a) => a.id === edit?.accountId || a.id === edit?.toAccountId,
    ),
  ]
  // An entry from before its account became an investment keeps it (MON-69).
  const cashAccounts = accounts.filter(
    (a) => !a.valueTracked || a.id === from?.accountId,
  )
  const defaultAccount =
    cashAccounts.find((a) => a.id === data.lastAccountId)?.id ??
    cashAccounts[0]?.id ??
    ''

  // From the device, as the sheet opens: the data can be from before midnight (MON-131).
  const [today] = useState(() => todayInPrague())
  const [id] = useState(() => edit?.id ?? waiting?.id ?? crypto.randomUUID())
  const [kind, setKind] = useState<Kind>(from?.kind ?? 'expense')
  /** The amount as typed, or a calculation that gives it: "600-200". */
  const [typed, setTyped] = useState(from?.amount ?? '')
  const [categoryId, setCategoryId] = useState<string | null>(
    from?.categoryId ?? null,
  )
  const [accountId, setAccountId] = useState(from?.accountId ?? defaultAccount)
  const [toAccountId, setToAccountId] = useState(
    from?.toAccountId ??
      accounts.find((a) => a.id !== (from?.accountId ?? defaultAccount))?.id ??
      '',
  )
  // The number shown in the field; the server gets it as text and parses it into minor units.
  const [toAmount, setToAmount] = useState<number | null>(
    from?.toAmount ? Number(from.toAmount) : null,
  )
  const [date, setDate] = useState(from?.date ?? today)
  const [what, setWhat] = useState(from?.what ?? '')
  const [note, setNote] = useState(from?.note ?? '')
  const [picking, setPicking] = useState(false)
  /** The past description the category came with, until either is changed. */
  const [cameWith, setCameWith] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const categories = useMemo(
    () =>
      [
        ...data.categories,
        ...(data.archived?.categories ?? []).filter(
          (c) => c.id === edit?.categoryId,
        ),
      ].filter((c) => c.kind === kind),
    [data.categories, data.archived, edit?.categoryId, kind],
  )
  const descriptions = useMemo(
    () => (data.descriptions ?? []).filter((d) => d.kind === kind),
    [data.descriptions, kind],
  )
  const selected = categories.find((c) => c.id === categoryId)

  const account = accounts.find((a) => a.id === accountId)
  const toAccount = accounts.find((a) => a.id === toAccountId)
  // Without its account, such as a waiting entry's archived one, the entry's own: never another.
  const currency: Currency =
    account?.currency ?? edit?.currency ?? waiting?.look.currency ?? 'CZK'
  const crossCurrency =
    kind === 'transfer' && !!toAccount && toAccount.currency !== currency
  const calculation = isCalculation(typed)
  // For what is shown and sent; the server parses the amount again.
  const result = calculation ? resultOf(typed) : textToMinor(typed)
  const minor = result ?? 0
  const amount = calculation ? minorToAmount(Math.max(minor, 0)) : typed
  // Closing the calculator keeps its result as the amount.
  if (calculation && !calculating)
    setTyped(minor > 0 && minor <= MAX_MINOR ? amount : '')
  const noAmount = !calculation
    ? null
    : result === null
      ? t.quickAdd.divideByZero
      : result <= 0
        ? t.quickAdd.notPositive
        : result > MAX_MINOR
          ? t.quickAdd.tooLarge
          : null
  // Said here, as an entry saved without a connection would be refused only later (MON-134).
  const wrongDay = date !== '' && !isDay(date)
  const valid =
    minor > 0 &&
    !noAmount &&
    !!account &&
    // Empty while the date field is cleared: nothing is saved until a day is chosen again.
    date !== '' &&
    !wrongDay &&
    (kind === 'transfer'
      ? !!toAccount &&
        toAccount.id !== account.id &&
        // NaN while the field's text cannot be read: nothing is saved then.
        (!crossCurrency || (toAmount ?? 0) > 0)
      : !!selected)

  const verb = from
    ? t.quickAdd.saveChanges
    : kind === 'transfer'
      ? t.quickAdd.saveTransfer
      : kind === 'income'
        ? t.quickAdd.saveIncome
        : t.quickAdd.saveExpense

  /** Runs what needs the server; without a connection the sheet stays open and says so. */
  function run(work: () => Promise<void>) {
    setError(null)
    startTransition(async () => {
      try {
        await work()
      } catch (error) {
        unstable_rethrow(error)
        setError(t.outbox.needsConnection)
      }
    })
  }

  function save() {
    if (!valid || pending) return
    const payload: EntryPayload = {
      kind,
      date,
      accountId,
      amount,
      categoryId: kind === 'transfer' ? null : categoryId,
      toAccountId: kind === 'transfer' ? toAccountId : null,
      toAmount: crossCurrency && toAmount !== null ? String(toAmount) : null,
      what,
      note,
    }
    const category =
      kind === 'transfer'
        ? t.transactions.transfer
        : selected
          ? fullNameOf(categories, selected)
          : ''
    const look: EntryLook = {
      amountMinor: minor,
      currency,
      category,
      account:
        kind === 'transfer'
          ? `${account?.name} → ${toAccount?.name}`
          : (account?.name ?? ''),
    }
    run(async () => {
      if (!edit) {
        const outcome = waiting
          ? await saveChanged(id, payload, look)
          : await saveNew({ id, payload, look })
        // Null: it was sent while the sheet was open, so it is changed like any saved one.
        if (outcome) {
          if (outcome.status === 'refused') return setError(outcome.message)
          if (outcome.status === 'failed') return setError(t.forms.failed)
          const label = what.trim() || category
          const words = formatMoney(minor, currency)
          return onSaved({
            message:
              outcome.status === 'waiting'
                ? t.outbox.stored(words, label)
                : t.quickAdd.saved(words, label),
            undo: waiting ? undefined : { type: 'withdraw', id },
          })
        }
      }
      const result = await updateTransactionAction(id, payload)
      if (result.status === 'error') return setError(result.message)
      onSaved({ message: t.quickAdd.changesSaved, undo: result.undo })
    })
  }

  function remove() {
    if (!from || pending) return
    run(async () => {
      if (waiting && (await removeWaiting(id)))
        return onSaved({
          message: t.quickAdd.deleted(
            formatMoney(waiting.look.amountMinor, waiting.look.currency),
          ),
          undo: { type: 'requeue', entry: waiting },
        })
      const result = await deleteTransactionAction(id)
      if (result.status === 'error') return setError(result.message)
      onSaved({
        message: t.quickAdd.deleted(result.amount),
        undo: result.undo,
      })
    })
  }

  // On a computer, digits typed anywhere outside a text field go to the amount; Enter saves.
  // While the search is open, it has the keys.
  const keysRef = useRef({ save, picking, typed, onCalculating })
  useEffect(() => {
    keysRef.current = { save, picking, typed, onCalculating }
  })
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (keysRef.current.picking) return
      const target = event.target as HTMLElement
      const inField = target.matches('input, textarea, select')
      if (event.key === 'Enter') {
        // Enter on a chip just tapped (a radio) still saves (prototype); buttons keep their own Enter.
        if (target.matches('button')) return
        event.preventDefault()
        // The Enter that has just chosen a category in the search does not also save.
        if (target.matches('[type="search"]')) return
        keysRef.current.save()
        return
      }
      if (inField) return
      if (
        /^\d$/.test(event.key) ||
        [',', '.', 'Backspace'].includes(event.key) ||
        isSign(event.key)
      ) {
        event.preventDefault()
        if (isSign(event.key) && keysRef.current.typed)
          keysRef.current.onCalculating()
        setTyped((current) => applyCalculationKey(current, event.key))
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const description = (
    <TextField
      label={t.quickAdd.what}
      placeholder={t.quickAdd.whatPlaceholder}
      value={what}
      onValueChange={(next) => {
        setWhat(next)
        setCameWith(null)
      }}
      maxLength={500}
      autoComplete="off"
    />
  )

  if (cashAccounts.length === 0) {
    return (
      <div className={styles.form}>
        <p>{t.quickAdd.noAccounts}</p>
        <Link href="/accounts">{t.quickAdd.goToAccounts}</Link>
      </div>
    )
  }

  const showNumber = (text: string) =>
    markThousands(text.replace(',', decimalMark))
  // Without a result, or with one too long to write out, the save button says what is wrong.
  const shown = Math.abs(minor) > MAX_MINOR ? 0 : minor
  const amountText = `${
    calculation
      ? `${shown < 0 ? '−' : ''}${showNumber(minorToAmount(shown))}`
      : showNumber(typed || '0')
  }\u00a0${currencySymbol(currency)}`
  const yesterday = addDays(today, -1)
  return (
    <div className={styles.form}>
      <div className={styles.kind}>
        <Segmented
          label={t.quickAdd.kind}
          value={kind}
          onChange={(next) => {
            setKind(next)
            setPicking(false)
            if (next !== 'transfer' && selected && selected.kind !== next) {
              setCategoryId(null)
              setCameWith(null)
            }
          }}
          options={[
            { value: 'expense', label: t.quickAdd.expense },
            { value: 'income', label: t.quickAdd.income },
            { value: 'transfer', label: t.quickAdd.transfer },
          ]}
        />
      </div>

      {calculating && (
        <p className={styles.calculation}>
          <span>{calculation && showCalculation(typed, showNumber)}</span>
        </p>
      )}
      {/* Read out as it changes; not a status role, which the toast uses. */}
      <p
        className={[
          styles.amount,
          kind === 'income' && styles.income,
          // More than 6 characters typed, at .amount's 56 px, do not fit a phone beside the currency.
          (calculation ? minorToAmount(shown) : typed).length > 6 &&
            styles.long,
        ]
          .filter(Boolean)
          .join(' ')}
        style={{ '--ems': figureEms(amountText).toFixed(2) } as CSSProperties}
        aria-live="polite"
      >
        <span className="sr-only">{t.quickAdd.amount}: </span>
        <Figure text={amountText} />
      </p>

      <Keypad
        onKey={(key) =>
          setTyped((current) => applyCalculationKey(current, key))
        }
        extra={
          calculating
            ? SIGNS.map((key) => ({
                key,
                shown: SHOWN_SIGNS[key],
                label: t.quickAdd.signs[key],
              }))
            : undefined
        }
        labels={{
          backspace: t.quickAdd.backspace,
          decimal: t.quickAdd.decimal,
        }}
      />

      {kind === 'transfer' ? (
        <>
          <ChoiceChips
            label={t.quickAdd.fromAccount}
            options={cashAccounts.map(accountOption)}
            value={accountId}
            onValueChange={setAccountId}
          />
          <div className={styles.field}>
            <ChoiceChips
              label={t.quickAdd.toAccount}
              options={accounts.map(accountOption)}
              value={toAccountId}
              onValueChange={setToAccountId}
            />
            {toAccountId === accountId && (
              <Note tone="problem" role="alert">
                {t.quickAdd.sameAccount}
              </Note>
            )}
          </div>
          {crossCurrency && toAccount && (
            <AmountField
              label={t.quickAdd.toAmount(toAccount.currency)}
              hint={t.quickAdd.toAmountHint}
              min={0.01}
              value={toAmount}
              onValueChange={setToAmount}
              autoComplete="off"
            />
          )}
        </>
      ) : (
        <>
          <CategoryPicker
            kind={kind}
            categories={categories}
            descriptions={descriptions}
            today={today}
            value={categoryId}
            cameWith={cameWith}
            onCategory={(id) => {
              if (id !== categoryId) setCameWith(null)
              setCategoryId(id)
            }}
            onDescription={(past) => {
              setWhat(past.what)
              // With an archived category only the description is filled in.
              if (past.categoryId) setCategoryId(past.categoryId)
              setCameWith(past.categoryId && past.what)
            }}
            picking={picking}
            onPickingChange={setPicking}
            amount={amountText}
          />
          {description}
          <ChoiceChips
            label={t.quickAdd.account}
            options={cashAccounts.map(accountOption)}
            value={accountId}
            onValueChange={setAccountId}
          />
        </>
      )}

      <div className={styles.dateRow}>
        <ChoiceChips
          label={t.quickAdd.date}
          options={[
            { value: 'today', label: t.quickAdd.today },
            { value: 'yesterday', label: t.quickAdd.yesterday },
          ]}
          value={
            date === today ? 'today' : date === yesterday ? 'yesterday' : ''
          }
          onValueChange={(day) => setDate(day === 'today' ? today : yesterday)}
        />
        <DateField
          label={t.quickAdd.pickDate}
          hideLabel
          className={styles.date}
          value={date}
          max={today}
          onValueChange={setDate}
          error={wrongDay ? t.forms.dateInvalid : undefined}
        />
      </div>

      {kind === 'transfer' && description}
      <TextField
        label={t.quickAdd.note}
        placeholder={t.quickAdd.notePlaceholder}
        value={note}
        onValueChange={setNote}
        maxLength={500}
        autoComplete="off"
      />

      {!error && waiting?.problem && (
        <Banner tone="problem" alert={false}>
          {waiting.problem}
        </Banner>
      )}
      {error && <Banner tone="problem">{error}</Banner>}

      <div className={styles.foot}>
        {from && (
          <Button variant="danger" onClick={remove} disabled={pending}>
            {t.quickAdd.delete}
          </Button>
        )}
        <Button block onClick={save} disabled={!valid} busy={pending}>
          {noAmount ?? verb}
          {!noAmount && minor > 0 && ` · ${exact.formatMoney(minor, currency)}`}
        </Button>
      </div>
    </div>
  )
}

/** An account as a chip, with its mark, and its currency before the name when it is not CZK. */
function accountOption(account: QuickAddData['accounts'][number]) {
  return {
    value: account.id,
    label: account.name,
    // Missing on a device whose accounts an older version of the app stored (MON-100).
    icon: account.icon ? <AccountMark account={account} /> : undefined,
    tag: account.currency !== 'CZK' ? account.currency : undefined,
  }
}
