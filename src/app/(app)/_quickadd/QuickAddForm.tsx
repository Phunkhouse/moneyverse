'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import type { QuickAddData, TransactionItem } from '@/app/_lib/money.ts'
import {
  DEFAULT_CATEGORY_ICON,
  type CategoryIcon,
} from '@/server/money/types.ts'
import { currencySymbol, formatMoney, type Currency } from '@/ui/format.ts'
import {
  ActionChip,
  AmountField,
  applyKey,
  Banner,
  Button,
  ChoiceChips,
  DateField,
  IconPicker,
  Keypad,
  Note,
  Segmented,
  SpotIcon,
  TextField,
} from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import {
  createCategoryInlineAction,
  deleteTransactionAction,
  saveTransactionAction,
  type TransactionPayload,
  type UndoOp,
} from './actions.ts'
import styles from './quickadd.module.scss'

type Kind = 'expense' | 'income' | 'transfer'

const SHOWN_CATEGORIES = 6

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

/** Keypad text to minor units, for the save button's label only; the server parses again. */
function textToMinor(text: string) {
  if (!text) return 0
  const [whole, fraction = ''] = text.split(',')
  return Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0'))
}

type Props = {
  data: QuickAddData
  edit?: TransactionItem
  onSaved: (notice: { message: string; undo: UndoOp }) => void
}

/** The quick add sheet (W-4): keypad first, recent categories, last account and today filled in. */
export function QuickAddForm({ data, edit, onSaved }: Props) {
  const cashAccounts = data.accounts.filter((a) => !a.valueTracked)
  const defaultAccount =
    cashAccounts.find((a) => a.id === data.lastAccountId)?.id ??
    cashAccounts[0]?.id ??
    ''

  const [id] = useState(() => edit?.id ?? crypto.randomUUID())
  const [kind, setKind] = useState<Kind>(edit?.kind ?? 'expense')
  const [amount, setAmount] = useState(
    edit ? minorToText(edit.amountMinor) : '',
  )
  const [categoryId, setCategoryId] = useState<string | null>(
    edit?.categoryId ?? null,
  )
  const [accountId, setAccountId] = useState(edit?.accountId ?? defaultAccount)
  const [toAccountId, setToAccountId] = useState(
    edit?.toAccountId ??
      data.accounts.find((a) => a.id !== (edit?.accountId ?? defaultAccount))
        ?.id ??
      '',
  )
  // The number shown in the field; the server gets it as text and parses it into minor units.
  const [toAmount, setToAmount] = useState<number | null>(
    edit?.toAmountMinor ? edit.toAmountMinor / 100 : null,
  )
  const [date, setDate] = useState(edit?.date ?? data.today)
  const [what, setWhat] = useState(edit?.what ?? '')
  const [note, setNote] = useState(edit?.note ?? '')
  const [showAll, setShowAll] = useState(false)
  const [newCategory, setNewCategory] = useState<string | null>(null)
  // null: the default icon of the entry's kind.
  const [newIcon, setNewIcon] = useState<CategoryIcon | null>(null)
  const [extraCategories, setExtraCategories] = useState<
    QuickAddData['categories']
  >([])
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const categories = useMemo(() => {
    const known = new Set(data.categories.map((c) => c.id))
    return [
      ...data.categories,
      ...extraCategories.filter((c) => !known.has(c.id)),
    ].filter((c) => kind !== 'transfer' && c.kind === kind)
  }, [data.categories, extraCategories, kind])
  const selected = categories.find((c) => c.id === categoryId)
  const top = showAll ? categories : categories.slice(0, SHOWN_CATEGORIES)
  // The selected category stays visible even when it is not among the top ones.
  const shown = selected && !top.includes(selected) ? [...top, selected] : top

  const account = data.accounts.find((a) => a.id === accountId)
  const toAccount = data.accounts.find((a) => a.id === toAccountId)
  const currency: Currency = account?.currency ?? 'CZK'
  const crossCurrency =
    kind === 'transfer' && !!toAccount && toAccount.currency !== currency
  const minor = textToMinor(amount)
  const valid =
    minor > 0 &&
    !!account &&
    // Empty while the date field is cleared: nothing is saved until a day is chosen again.
    date !== '' &&
    (kind === 'transfer'
      ? !!toAccount &&
        toAccount.id !== account.id &&
        // NaN while the field's text cannot be read: nothing is saved then.
        (!crossCurrency || (toAmount ?? 0) > 0)
      : !!selected)

  const verb = edit
    ? cs.quickAdd.saveChanges
    : kind === 'transfer'
      ? cs.quickAdd.saveTransfer
      : kind === 'income'
        ? cs.quickAdd.saveIncome
        : cs.quickAdd.saveExpense

  function save() {
    if (!valid || pending) return
    const payload: TransactionPayload = {
      id,
      mode: edit ? 'update' : 'create',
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
    setError(null)
    startTransition(async () => {
      const result = await saveTransactionAction(payload)
      if (result.status === 'error') return setError(result.message)
      const label =
        what.trim() ||
        (kind === 'transfer'
          ? cs.transactions.transfer
          : (selected?.name ?? ''))
      onSaved({
        message: edit
          ? cs.quickAdd.changesSaved
          : cs.quickAdd.saved(result.amount, label),
        undo: result.undo,
      })
    })
  }

  function remove() {
    if (!edit || pending) return
    startTransition(async () => {
      const result = await deleteTransactionAction(edit.id)
      if (result.status === 'error') return setError(result.message)
      onSaved({
        message: cs.quickAdd.deleted(result.amount),
        undo: result.undo,
      })
    })
  }

  function addCategory() {
    const name = newCategory?.trim()
    if (!name || kind === 'transfer' || pending) return
    startTransition(async () => {
      const result = await createCategoryInlineAction(
        kind,
        name,
        newIcon ?? DEFAULT_CATEGORY_ICON[kind],
      )
      if (result.status === 'error') return setError(result.message)
      setExtraCategories((list) => [...list, result.category])
      setCategoryId(result.category.id)
      setNewCategory(null)
      setNewIcon(null)
      setError(null)
    })
  }

  // On a computer, digits typed anywhere outside a text field go to the amount; Enter saves.
  // A new category's name that is waiting comes first: Enter adds the category, wherever the focus
  // is (Safari moves none to a clicked icon), and never saves the entry from its fields.
  function enter(target: HTMLElement) {
    if (newCategory?.trim() && kind !== 'transfer') addCategory()
    else if (!target.closest('[data-new-category]')) save()
  }
  const enterRef = useRef(enter)
  useEffect(() => {
    enterRef.current = enter
  })
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement
      const inField = target.matches('input, textarea, select')
      if (event.key === 'Enter') {
        // Enter on a chip just tapped (a radio) still saves (prototype); buttons keep their own Enter.
        if (target.matches('button')) return
        event.preventDefault()
        enterRef.current(target)
        return
      }
      if (inField) return
      if (
        /^\d$/.test(event.key) ||
        [',', '.', 'Backspace'].includes(event.key)
      ) {
        event.preventDefault()
        setAmount((current) => applyKey(current, event.key))
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  if (cashAccounts.length === 0) {
    return (
      <div className={styles.form}>
        <p>{cs.quickAdd.noAccounts}</p>
        <Link href="/ucty">{cs.quickAdd.goToAccounts}</Link>
      </div>
    )
  }

  const yesterday = addDays(data.today, -1)
  return (
    <div className={styles.form}>
      <div className={styles.kind}>
        <Segmented
          label={cs.quickAdd.kind}
          value={kind}
          onChange={(next) => {
            setKind(next)
            if (next !== 'transfer' && selected && selected.kind !== next)
              setCategoryId(null)
          }}
          options={[
            { value: 'expense', label: cs.quickAdd.expense },
            { value: 'income', label: cs.quickAdd.income },
            { value: 'transfer', label: cs.quickAdd.transfer },
          ]}
        />
      </div>

      {/* Read out as it changes; not a status role, which the toast uses. */}
      <p
        className={[
          styles.amount,
          kind === 'income' && styles.income,
          // Characters as typed, without gaps between thousands: more than 8 at .amount's 56 px do
          // not fit a narrow phone beside the currency.
          amount.length > 8 && styles.long,
        ]
          .filter(Boolean)
          .join(' ')}
        aria-live="polite"
      >
        <span className="sr-only">{cs.quickAdd.amount}: </span>
        <span className="num">{amount || '0'}</span>
        <span className={styles.currency}>{currencySymbol(currency)}</span>
      </p>

      <Keypad
        onKey={(key) => setAmount((current) => applyKey(current, key))}
        labels={{
          backspace: cs.quickAdd.backspace,
          decimal: cs.quickAdd.decimal,
        }}
      />

      {kind === 'transfer' ? (
        <>
          <ChoiceChips
            label={cs.quickAdd.fromAccount}
            options={cashAccounts.map(accountOption)}
            value={accountId}
            onValueChange={setAccountId}
          />
          <div className={styles.field}>
            <ChoiceChips
              label={cs.quickAdd.toAccount}
              options={data.accounts.map(accountOption)}
              value={toAccountId}
              onValueChange={setToAccountId}
            />
            {toAccountId === accountId && (
              <Note tone="problem" role="alert">
                {cs.quickAdd.sameAccount}
              </Note>
            )}
          </div>
          {crossCurrency && toAccount && (
            <AmountField
              label={cs.quickAdd.toAmount(toAccount.currency)}
              hint={cs.quickAdd.toAmountHint}
              min={0.01}
              value={toAmount}
              onValueChange={setToAmount}
              autoComplete="off"
            />
          )}
        </>
      ) : (
        <>
          <div className={styles.field}>
            <ChoiceChips
              label={cs.quickAdd.category}
              options={shown.map((c) => ({
                value: c.id,
                label: c.name,
                icon: <SpotIcon name={c.icon} />,
              }))}
              value={categoryId ?? ''}
              onValueChange={setCategoryId}
            />
            {((!showAll && categories.length > SHOWN_CATEGORIES) ||
              newCategory === null) && (
              <div className={styles.actions}>
                {!showAll && categories.length > SHOWN_CATEGORIES && (
                  <ActionChip onClick={() => setShowAll(true)}>
                    {cs.quickAdd.moreCategories}
                  </ActionChip>
                )}
                {newCategory === null && (
                  <ActionChip onClick={() => setNewCategory('')}>
                    {cs.quickAdd.newCategory}
                  </ActionChip>
                )}
              </div>
            )}
            {categories.length === 0 && newCategory === null && (
              <Note>{cs.quickAdd.noCategories}</Note>
            )}
            {newCategory !== null && (
              <div className={styles.newCategory} data-new-category="">
                <TextField
                  label={cs.quickAdd.newCategoryName}
                  value={newCategory}
                  onValueChange={setNewCategory}
                  maxLength={80}
                  autoComplete="off"
                  autoFocus
                />
                <IconPicker
                  value={
                    newIcon ??
                    DEFAULT_CATEGORY_ICON[
                      kind === 'income' ? 'income' : 'expense'
                    ]
                  }
                  onValueChange={setNewIcon}
                />
                <Button variant="ghost" onClick={addCategory} busy={pending}>
                  {cs.quickAdd.addCategory}
                </Button>
              </div>
            )}
          </div>
          <ChoiceChips
            label={cs.quickAdd.account}
            options={cashAccounts.map(accountOption)}
            value={accountId}
            onValueChange={setAccountId}
          />
        </>
      )}

      <div className={styles.dateRow}>
        <ChoiceChips
          label={cs.quickAdd.date}
          options={[
            { value: 'today', label: cs.quickAdd.today },
            { value: 'yesterday', label: cs.quickAdd.yesterday },
          ]}
          value={
            date === data.today
              ? 'today'
              : date === yesterday
                ? 'yesterday'
                : ''
          }
          onValueChange={(day) =>
            setDate(day === 'today' ? data.today : yesterday)
          }
        />
        <DateField
          label={cs.quickAdd.pickDate}
          hideLabel
          className={styles.date}
          value={date}
          max={data.today}
          onValueChange={setDate}
        />
      </div>

      <TextField
        label={cs.quickAdd.what}
        placeholder={cs.quickAdd.whatPlaceholder}
        value={what}
        onValueChange={setWhat}
        maxLength={500}
        autoComplete="off"
      />
      <TextField
        label={cs.quickAdd.note}
        placeholder={cs.quickAdd.notePlaceholder}
        value={note}
        onValueChange={setNote}
        maxLength={500}
        autoComplete="off"
      />

      {error && <Banner tone="problem">{error}</Banner>}

      <div className={styles.foot}>
        {edit && (
          <Button variant="danger" onClick={remove} disabled={pending}>
            {cs.quickAdd.delete}
          </Button>
        )}
        <Button block onClick={save} disabled={!valid} busy={pending}>
          {verb}
          {minor > 0 && ` · ${formatMoney(minor, currency)}`}
        </Button>
      </div>
    </div>
  )
}

/** An account as a chip, with its currency before the name when it is not CZK. */
function accountOption(account: QuickAddData['accounts'][number]) {
  return {
    value: account.id,
    label: account.name,
    tag: account.currency !== 'CZK' ? account.currency : undefined,
  }
}
