'use client'

import { useState, useTransition } from 'react'
import { fullNameOf } from '@/app/_lib/category-choices.ts'
import type { QuickAddData, RecurringPayment } from '@/app/_lib/money.ts'
import {
  AmountField,
  Banner,
  Button,
  CountField,
  DateField,
  Note,
  Segmented,
  Select,
  Switch,
  TextField,
  TimeField,
} from '@/ui/kit/index.ts'
import { todayInPrague } from '@/ui/format.ts'
import { useWords } from '#words'
import { endRecurringAction, saveRecurringAction } from './actions.ts'
import { NOON } from './next-up.ts'
import styles from './recurring.module.scss'

/** The cadences offered by name; any other is "Custom". */
const EVERY = [1, 3, 6, 12]

/** Sets up or changes a recurring payment, income or transfer (R-15). */
export function RecurringForm({
  data,
  edit,
  onSaved,
  onEnded,
}: {
  data: QuickAddData
  edit?: RecurringPayment
  onSaved: () => void
  onEnded: () => void
}) {
  const { t } = useWords()

  // Money leaves or arrives on an everyday account; an investment can only be a transfer's target.
  const cash = data.accounts.filter((a) => !a.valueTracked)
  const known = (id: string | null | undefined, list: { id: string }[]) =>
    id && list.some((one) => one.id === id) ? id : ''

  const [id] = useState(() => edit?.id ?? crypto.randomUUID())
  const [kind, setKind] = useState(edit?.kind ?? 'expense')
  const [name, setName] = useState(edit?.name ?? '')
  const [amount, setAmount] = useState<number | null>(
    edit ? edit.amountMinor / 100 : null,
  )
  const [toAmount, setToAmount] = useState<number | null>(
    edit?.toAmountMinor ? edit.toAmountMinor / 100 : null,
  )
  // Something archived since is not offered, so it has to be chosen again.
  const [accountId, setAccountId] = useState(
    edit
      ? known(edit.accountId, cash)
      : known(data.lastAccountId, cash) || (cash[0]?.id ?? ''),
  )
  const [toAccountId, setToAccountId] = useState(
    known(edit?.toAccountId, data.accounts),
  )
  const [categoryId, setCategoryId] = useState(
    known(edit?.categoryId, data.categories),
  )
  const saved = edit?.everyMonths ?? 1
  const [custom, setCustom] = useState(!EVERY.includes(saved))
  const [named, setNamed] = useState(custom ? 1 : saved)
  // Custom starts at 2 months, the shortest one without a name of its own.
  const [unit, setUnit] = useState<'months' | 'years'>(
    custom && saved % 12 === 0 ? 'years' : 'months',
  )
  const [count, setCount] = useState<number | null>(
    custom ? saved / (unit === 'years' ? 12 : 1) : 2,
  )
  // Rounded as the field does when it is left, for Enter pressed inside it.
  const everyMonths = custom
    ? Math.round(count ?? 0) * (unit === 'years' ? 12 : 1)
    : named
  // From the device: the data can be from before midnight (MON-131).
  const [date, setDate] = useState(() => edit?.nextOn ?? todayInPrague())
  const [automatic, setAutomatic] = useState(Boolean(edit?.automaticAt))
  const [time, setTime] = useState(edit?.automaticAt ?? NOON)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const categories = data.categories.filter((c) => c.kind === kind)
  const account = data.accounts.find((a) => a.id === accountId)
  const target = data.accounts.find((a) => a.id === toAccountId)
  const crosses =
    kind === 'transfer' &&
    !!account &&
    !!target &&
    account.currency !== target.currency

  const choices = (list: { id: string; name: string }[]) => [
    { value: '', label: t.recurring.choose },
    ...list.map((one) => ({ value: one.id, label: one.name })),
  ]
  const accountChoices = (list: QuickAddData['accounts']) =>
    choices(list.map((a) => ({ id: a.id, name: `${a.name} (${a.currency})` })))

  function save() {
    setMessage(null)
    startTransition(async () => {
      const result = await saveRecurringAction({
        id,
        mode: edit ? 'update' : 'create',
        kind,
        name,
        // As plain text: the server parses and checks it into minor units.
        amount: String(amount ?? ''),
        toAmount: String(toAmount ?? ''),
        accountId,
        toAccountId,
        categoryId,
        everyMonths,
        date: edit && date === edit.nextOn ? null : date,
        nextOn: edit?.nextOn ?? date,
        automaticAt: automatic ? time : null,
      })
      if (result.status === 'ok') return onSaved()
      setErrors(result.fields ?? {})
      setMessage(result.fields ? null : result.message)
    })
  }

  function end() {
    if (!edit) return
    startTransition(async () => {
      const result = await endRecurringAction(edit.id, true)
      if (result.status === 'ok') onEnded()
      else setMessage(result.message)
    })
  }

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <Segmented
        label={t.quickAdd.kind}
        value={kind}
        onChange={(next) => {
          setKind(next)
          setCategoryId('')
        }}
        options={[
          { value: 'expense', label: t.quickAdd.expense },
          { value: 'income', label: t.quickAdd.income },
          { value: 'transfer', label: t.quickAdd.transfer },
        ]}
      />
      <TextField
        label={t.recurring.name}
        placeholder={t.recurring.namePlaceholder}
        value={name}
        onValueChange={setName}
        maxLength={80}
        autoComplete="off"
        error={errors.name}
        data-autofocus=""
      />
      <AmountField
        label={t.recurring.amount(account?.currency ?? 'CZK')}
        value={amount}
        onValueChange={setAmount}
        autoComplete="off"
        error={errors.amount}
      />
      <Select
        label={
          kind === 'transfer' ? t.quickAdd.fromAccount : t.quickAdd.account
        }
        value={accountId}
        onValueChange={setAccountId}
        options={accountChoices(cash)}
        error={errors.accountId}
      />
      {kind === 'transfer' ? (
        <Select
          label={t.quickAdd.toAccount}
          value={toAccountId}
          onValueChange={setToAccountId}
          options={accountChoices(data.accounts)}
          error={errors.toAccountId}
        />
      ) : (
        <Select
          label={t.quickAdd.category}
          value={categoryId}
          onValueChange={setCategoryId}
          options={choices(
            categories.map((c) => ({
              id: c.id,
              name: fullNameOf(categories, c),
            })),
          )}
          error={errors.categoryId}
        />
      )}
      {kind !== 'transfer' && categories.length === 0 && (
        <Note>{t.recurring.noCategories}</Note>
      )}
      {crosses && (
        <AmountField
          label={t.quickAdd.toAmount(target.currency)}
          value={toAmount}
          onValueChange={setToAmount}
          autoComplete="off"
          error={errors.toAmount}
        />
      )}
      <Select
        label={t.recurring.repeat}
        value={custom ? 'custom' : String(named)}
        onValueChange={(value) => {
          setCustom(value === 'custom')
          if (value !== 'custom') setNamed(Number(value))
        }}
        options={[
          ...EVERY.map((months) => ({
            value: String(months),
            label: t.recurring.every(months),
          })),
          { value: 'custom', label: t.recurring.custom },
        ]}
      />
      {custom && (
        <div className={styles.custom}>
          <CountField
            label={t.recurring.customCount}
            value={count}
            onValueChange={setCount}
            min={1}
            max={unit === 'years' ? 10 : 120}
            autoComplete="off"
            error={errors.everyMonths}
          />
          <Select
            label={t.recurring.customUnit}
            value={unit}
            onValueChange={(value) => setUnit(value as typeof unit)}
            options={(['months', 'years'] as const).map((one) => ({
              value: one,
              label: t.recurring.units[one](count ?? 0),
            }))}
          />
        </div>
      )}
      <DateField
        label={edit ? t.recurring.nextDue : t.recurring.firstOn}
        hint={Number(date.slice(8)) > 28 ? t.recurring.dayHint : undefined}
        value={date}
        onValueChange={setDate}
        error={errors.date}
      />
      <Switch
        label={t.recurring.automatic}
        hint={t.recurring.automaticHint}
        checked={automatic}
        onCheckedChange={setAutomatic}
      />
      {automatic && (
        <TimeField
          label={t.recurring.automaticTime}
          hint={t.recurring.automaticTimeHint}
          value={time}
          onValueChange={setTime}
          error={errors.automaticAt}
        />
      )}
      {message && <Banner tone="problem">{message}</Banner>}
      <Button type="submit" block busy={pending}>
        {t.recurring.save}
      </Button>
      {edit && (
        <>
          <Button variant="ghost" block onClick={end} disabled={pending}>
            {t.recurring.end}
          </Button>
          <p className={styles.muted}>{t.recurring.endHint}</p>
        </>
      )}
    </form>
  )
}
