'use client'

import Link from 'next/link'
import { unstable_rethrow } from 'next/navigation'
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react'
import {
  fullNameOf,
  groupCategories,
  shortNames,
} from '@/app/_lib/category-choices.ts'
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
import {
  type ColorName,
  DEFAULT_CATEGORY_ICON,
  type IconName,
} from '@/server/money/types.ts'
import type { Currency } from '@/ui/format.ts'
import { CategoryLook } from '../_category/CategoryLook.tsx'
import {
  AccountMark,
  ActionChip,
  AmountField,
  applyKey,
  Banner,
  Button,
  ChoiceChips,
  DateField,
  Figure,
  Keypad,
  Note,
  Segmented,
  Select,
  SpotIcon,
  TextField,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import {
  createCategoryInlineAction,
  deleteTransactionAction,
  updateTransactionAction,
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
  /** On the offline page: without what always needs a connection. */
  offlinePage?: boolean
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

/** The quick add sheet (W-4): keypad first, recent categories, last account and today filled in. */
export function QuickAddForm({
  data,
  edit,
  waiting,
  offlinePage = false,
  onSaved,
}: Props) {
  const { t, formatMoney, currencySymbol, decimalMark } = useWords()

  const from = edit ? fieldsOf(edit) : waiting?.payload
  // An entry from before its account became an investment keeps it (MON-69).
  const cashAccounts = data.accounts.filter(
    (a) => !a.valueTracked || a.id === from?.accountId,
  )
  const defaultAccount =
    cashAccounts.find((a) => a.id === data.lastAccountId)?.id ??
    cashAccounts[0]?.id ??
    ''

  const [id] = useState(() => edit?.id ?? waiting?.id ?? crypto.randomUUID())
  const [kind, setKind] = useState<Kind>(from?.kind ?? 'expense')
  const [amount, setAmount] = useState(from?.amount ?? '')
  const [categoryId, setCategoryId] = useState<string | null>(
    from?.categoryId ?? null,
  )
  const [accountId, setAccountId] = useState(from?.accountId ?? defaultAccount)
  const [toAccountId, setToAccountId] = useState(
    from?.toAccountId ??
      data.accounts.find((a) => a.id !== (from?.accountId ?? defaultAccount))
        ?.id ??
      '',
  )
  // The number shown in the field; the server gets it as text and parses it into minor units.
  const [toAmount, setToAmount] = useState<number | null>(
    from?.toAmount ? Number(from.toAmount) : null,
  )
  const [date, setDate] = useState(from?.date ?? data.today)
  const [what, setWhat] = useState(from?.what ?? '')
  const [note, setNote] = useState(from?.note ?? '')
  const [showAll, setShowAll] = useState(false)
  const [newCategory, setNewCategory] = useState<string | null>(null)
  const [newParentId, setNewParentId] = useState('')
  // null: its main category's icon, or the default of the entry's kind.
  const [newIcon, setNewIcon] = useState<IconName | null>(null)
  // null: its main category's colour, or its icon's.
  const [newColor, setNewColor] = useState<ColorName | null>(null)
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
  // Everything at once is easier to go through under the main categories.
  const { groups, single } = groupCategories(showAll ? categories : [])
  const mains = categories.filter((c) => !c.parentId)
  const newMain = mains.find((c) => c.id === newParentId)
  const iconOfNew =
    newIcon ??
    newMain?.icon ??
    DEFAULT_CATEGORY_ICON[kind === 'income' ? 'income' : 'expense']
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

  function addCategory() {
    const name = newCategory?.trim()
    if (!name || kind === 'transfer' || pending) return
    run(async () => {
      const result = await createCategoryInlineAction(
        kind,
        name,
        iconOfNew,
        newColor,
        newMain?.id ?? null,
      )
      if (result.status === 'error') return setError(result.message)
      setExtraCategories((list) => [...list, result.category])
      setCategoryId(result.category.id)
      setNewCategory(null)
      setNewIcon(null)
      setNewColor(null)
      setNewParentId('')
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
        // In the search for an icon, it neither adds the category nor saves.
        if (target.matches('[type="search"]')) return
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
        <p>{t.quickAdd.noAccounts}</p>
        <Link href="/accounts">{t.quickAdd.goToAccounts}</Link>
      </div>
    )
  }

  /** Chips for one choice of a category; several groups share the choice. */
  const categoryChips = (label: string, options: typeof categories) => {
    const names = shortNames(categories, options)
    return (
      <ChoiceChips
        label={label}
        options={options.map((c) => ({
          value: c.id,
          label: names.get(c.id)!,
          icon: <SpotIcon name={c.icon} tint={c.color} />,
        }))}
        value={options.some((c) => c.id === categoryId) ? categoryId! : ''}
        onValueChange={setCategoryId}
      />
    )
  }

  const yesterday = addDays(data.today, -1)
  return (
    <div className={styles.form}>
      <div className={styles.kind}>
        <Segmented
          label={t.quickAdd.kind}
          value={kind}
          onChange={(next) => {
            setKind(next)
            if (next !== 'transfer' && selected && selected.kind !== next)
              setCategoryId(null)
          }}
          options={[
            { value: 'expense', label: t.quickAdd.expense },
            { value: 'income', label: t.quickAdd.income },
            { value: 'transfer', label: t.quickAdd.transfer },
          ]}
        />
      </div>

      {/* Read out as it changes; not a status role, which the toast uses. */}
      <p
        className={[
          styles.amount,
          kind === 'income' && styles.income,
          // Characters as typed, without gaps between thousands: more than 6 at .amount's 56 px do
          // not fit a narrow phone beside the currency.
          amount.length > 6 && styles.long,
        ]
          .filter(Boolean)
          .join(' ')}
        aria-live="polite"
      >
        <span className="sr-only">{t.quickAdd.amount}: </span>
        <Figure
          text={`${(amount || '0').replace(',', decimalMark)}\u00a0${currencySymbol(currency)}`}
        />
      </p>

      <Keypad
        onKey={(key) => setAmount((current) => applyKey(current, key))}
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
              options={data.accounts.map(accountOption)}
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
          <div className={styles.field}>
            {groups.length === 0 ? (
              categoryChips(t.quickAdd.category, shown)
            ) : (
              <div className={styles.groups}>
                {groups.map(({ main, items }) => (
                  <Fragment key={main.id}>
                    {categoryChips(main.name, items)}
                  </Fragment>
                ))}
                {single.length > 0 &&
                  categoryChips(t.quickAdd.singleCategories, single)}
              </div>
            )}
            {((!showAll && categories.length > SHOWN_CATEGORIES) ||
              (newCategory === null && !offlinePage)) && (
              <div className={styles.actions}>
                {!showAll && categories.length > SHOWN_CATEGORIES && (
                  <ActionChip onClick={() => setShowAll(true)}>
                    {t.quickAdd.moreCategories}
                  </ActionChip>
                )}
                {newCategory === null && !offlinePage && (
                  <ActionChip onClick={() => setNewCategory('')}>
                    {t.quickAdd.newCategory}
                  </ActionChip>
                )}
              </div>
            )}
            {categories.length === 0 && newCategory === null && (
              <Note>{t.quickAdd.noCategories}</Note>
            )}
            {newCategory !== null && (
              <div className={styles.newCategory} data-new-category="">
                <TextField
                  label={t.quickAdd.newCategoryName}
                  value={newCategory}
                  onValueChange={setNewCategory}
                  maxLength={80}
                  autoComplete="off"
                  autoFocus
                />
                {mains.length > 0 && (
                  <Select
                    label={t.categories.parent}
                    value={newParentId}
                    onValueChange={setNewParentId}
                    options={[
                      { value: '', label: t.categories.noParent },
                      ...mains.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                )}
                <CategoryLook
                  icon={iconOfNew}
                  color={newColor}
                  main={newMain}
                  onIconChange={setNewIcon}
                  onColorChange={setNewColor}
                />
                <div className={styles.addCategory}>
                  <Button
                    variant="ghost"
                    block
                    onClick={addCategory}
                    busy={pending}
                  >
                    {t.quickAdd.addCategory}
                  </Button>
                </div>
              </div>
            )}
          </div>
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
          label={t.quickAdd.pickDate}
          hideLabel
          className={styles.date}
          value={date}
          max={data.today}
          onValueChange={setDate}
        />
      </div>

      <TextField
        label={t.quickAdd.what}
        placeholder={t.quickAdd.whatPlaceholder}
        value={what}
        onValueChange={setWhat}
        maxLength={500}
        autoComplete="off"
      />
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
          {verb}
          {minor > 0 && ` · ${formatMoney(minor, currency)}`}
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
