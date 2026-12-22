'use client'

import { useState, useTransition } from 'react'
import type { RecurringOccurrence } from '@/app/_lib/money.ts'
import { formatDayMonth, formatDayShort, type IsoDate } from '@/ui/format.ts'
import {
  ActionChip,
  AmountField,
  Banner,
  Button,
  DateField,
  Money,
  Row,
  RowList,
  Sheet,
  SpotIcon,
  Tag,
} from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import { undoAction } from '../_quickadd/actions.ts'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import {
  confirmRecurringAction,
  skipRecurringAction,
  type Done,
} from './actions.ts'
import styles from './recurring.module.scss'

type Look = Pick<
  RecurringOccurrence,
  'kind' | 'amountMinor' | 'currency' | 'categoryIcon'
>

/** Income in green with a plus, payments with a minus, transfers without a sign, as in lists. */
export function RecurringAmount({ of }: { of: Look }) {
  const income = of.kind === 'income'
  return (
    <Money
      minor={of.kind === 'expense' ? -of.amountMinor : of.amountMinor}
      currency={of.currency}
      tone={income ? 'signed' : 'plain'}
      signed={income}
    />
  )
}

export function RecurringIcon({ of }: { of: Look }) {
  return (
    <SpotIcon
      name={of.kind === 'transfer' ? 'transfer' : (of.categoryIcon ?? 'tag')}
    />
  )
}

/** "Běžný účet → Spoření" for a transfer, otherwise the account. */
export function whereOf(
  of: Pick<RecurringOccurrence, 'accountName' | 'toAccountName'>,
) {
  return of.toAccountName
    ? `${of.accountName} → ${of.toAccountName}`
    : of.accountName
}

const toUndo = (result: Done) =>
  result.status === 'ok'
    ? { message: cs.quickAdd.undone }
    : { message: result.message, problem: true }

/** Months of recurring payments, with what can be done about each (R-16, R-30). */
export function Occurrences({
  items,
  today,
  dated = true,
  brief = false,
}: {
  items: RecurringOccurrence[]
  today: string
  /** Leave the day out under a heading that already says it. */
  dated?: boolean
  /** Přehled: only confirming, the rest is on Plán. */
  brief?: boolean
}) {
  const { notify } = useQuickAdd()
  const [changing, setChanging] = useState<RecurringOccurrence | null>(null)
  const [pending, startTransition] = useTransition()

  const confirmed = (name: string, amount: string, transactionId: string) =>
    notify({
      message: cs.quickAdd.saved(amount, name),
      undo: async () =>
        toUndo(await undoAction({ type: 'delete', id: transactionId })),
    })

  function confirm(item: RecurringOccurrence) {
    startTransition(async () => {
      const result = await confirmRecurringAction(item.recurringId, item.month)
      if (result.status === 'error')
        notify({ message: result.message, problem: true })
      else confirmed(item.name, result.amount, result.transactionId)
    })
  }

  function skip(item: RecurringOccurrence, skipped: boolean) {
    startTransition(async () => {
      const set = (to: boolean) =>
        skipRecurringAction(item.recurringId, item.month, to)
      const result = await set(skipped)
      if (result.status === 'error')
        notify({ message: result.message, problem: true })
      else
        notify({
          message: skipped
            ? cs.recurring.skippedToast(item.name)
            : cs.quickAdd.undone,
          undo: skipped ? async () => toUndo(await set(false)) : undefined,
        })
    })
  }

  return (
    <>
      <RowList>
        {items.map((item) => {
          const about = (
            <span className="sr-only">
              {cs.recurring.about(
                item.name,
                formatDayMonth(item.dueOn as IsoDate),
              )}
            </span>
          )
          return (
            <li key={`${item.recurringId}:${item.month}`}>
              <Row
                lead={<RecurringIcon of={item} />}
                title={
                  <span className={styles.name}>
                    {item.name}
                    {item.state !== 'planned' && (
                      <Tag tone={TONE[item.state]}>
                        {cs.recurring[STATE[item.state]]}
                      </Tag>
                    )}
                  </span>
                }
                meta={[
                  dated &&
                    formatDayShort(item.dueOn as IsoDate, today as IsoDate),
                  whereOf(item),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                trail={<RecurringAmount of={item} />}
                trailSub={
                  item.currency !== 'CZK' && item.czk !== null ? (
                    <>
                      ≈{' '}
                      <Money
                        minor={item.czk}
                        currency="CZK"
                        estimated={item.estimated}
                      />
                    </>
                  ) : undefined
                }
              />
              {item.state === 'due' && item.archived && (
                <p className={styles.archived}>{cs.recurring.archived}</p>
              )}
              {(item.state === 'due' ||
                (!brief && item.state !== 'confirmed')) && (
                <div className={styles.actions}>
                  {item.state === 'due' && !item.archived && (
                    <>
                      <ActionChip
                        className={styles.confirm}
                        disabled={pending}
                        onClick={() => confirm(item)}
                      >
                        {cs.recurring.confirm}
                        {about}
                      </ActionChip>
                      {!brief && (
                        <ActionChip
                          disabled={pending}
                          onClick={() => setChanging(item)}
                        >
                          {cs.recurring.other}
                          {about}
                        </ActionChip>
                      )}
                    </>
                  )}
                  {!brief && (
                    <ActionChip
                      disabled={pending}
                      onClick={() => skip(item, item.state !== 'skipped')}
                    >
                      {item.state === 'skipped'
                        ? cs.recurring.unskip
                        : cs.recurring.skip}
                      {about}
                    </ActionChip>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </RowList>
      <Sheet
        open={changing !== null}
        onClose={() => setChanging(null)}
        title={cs.recurring.confirmTitle}
      >
        {changing && (
          <ConfirmForm
            key={`${changing.recurringId}:${changing.month}`}
            item={changing}
            today={today}
            onSaved={(amount, transactionId) => {
              setChanging(null)
              confirmed(changing.name, amount, transactionId)
            }}
          />
        )}
      </Sheet>
    </>
  )
}

const TONE = {
  due: 'attention',
  confirmed: 'done',
  skipped: 'neutral',
} as const
const STATE = {
  due: 'unconfirmed',
  confirmed: 'confirmed',
  skipped: 'skipped',
} as const

/** A month that came out differently: another amount or day, for this month only. */
function ConfirmForm({
  item,
  today,
  onSaved,
}: {
  item: RecurringOccurrence
  today: string
  onSaved: (amount: string, transactionId: string) => void
}) {
  const crosses = item.toCurrency !== null && item.toCurrency !== item.currency
  const [amount, setAmount] = useState<number | null>(item.amountMinor / 100)
  const [toAmount, setToAmount] = useState<number | null>(
    (item.toAmountMinor ?? 0) / 100,
  )
  const [date, setDate] = useState(item.dueOn)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function save() {
    setMessage(null)
    startTransition(async () => {
      const result = await confirmRecurringAction(
        item.recurringId,
        item.month,
        {
          // As plain text: the server parses and checks it into minor units.
          amount: String(amount ?? ''),
          toAmount: crosses ? String(toAmount ?? '') : null,
          date,
        },
      )
      if (result.status === 'ok')
        return onSaved(result.amount, result.transactionId)
      setErrors(result.fields ?? {})
      setMessage(result.fields ? null : result.message)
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
      <p>
        <b>{item.name}</b> · {whereOf(item)}
      </p>
      <AmountField
        label={cs.recurring.amount(item.currency)}
        value={amount}
        onValueChange={setAmount}
        error={errors.amount}
        autoComplete="off"
        data-autofocus=""
      />
      {crosses && (
        <AmountField
          label={cs.quickAdd.toAmount(item.toCurrency!)}
          value={toAmount}
          onValueChange={setToAmount}
          error={errors.toAmount}
          autoComplete="off"
        />
      )}
      <DateField
        label={cs.recurring.paidOn}
        value={date}
        max={today}
        onValueChange={setDate}
        error={errors.date}
      />
      <p className={styles.muted}>{cs.recurring.onlyThisTime}</p>
      {message && <Banner tone="problem">{message}</Banner>}
      <Button type="submit" block busy={pending}>
        {cs.recurring.confirm}
      </Button>
    </form>
  )
}
