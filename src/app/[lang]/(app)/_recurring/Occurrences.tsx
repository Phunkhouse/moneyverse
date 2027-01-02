'use client'

import { useState, useTransition } from 'react'
import type { RecurringOccurrence } from '@/app/_lib/money.ts'
import type { IsoDate } from '@/ui/format.ts'
import {
  ActionChip,
  AmountField,
  Banner,
  Button,
  DateField,
  DateLeaf,
  DateLeafGap,
  Money,
  Row,
  RowList,
  Sheet,
  SpotIcon,
  Tag,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { undoAction } from '../_quickadd/actions.ts'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import {
  confirmRecurringAction,
  skipRecurringAction,
  type Done,
} from './actions.ts'
import { farYear, NOON, waits } from './next-up.ts'
import styles from './recurring.module.scss'

type Look = Pick<
  RecurringOccurrence,
  'kind' | 'amountMinor' | 'currency' | 'categoryIcon' | 'categoryColor'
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

/**
 * The smaller line under a payment's name: what it is for and its account. The leaf beside it is
 * silent, so `date` says the day to a screen reader; `year` shows where the leaf could mislead.
 */
export function RecurringAbout({
  of,
  date,
  year,
}: {
  of: Look & Parameters<typeof whereOf>[0] & { categoryName: string | null }
  date?: string
  year?: string | null
}) {
  return (
    <span className={styles.about}>
      {date && <span className="sr-only">{date}, </span>}
      <SpotIcon
        small
        name={of.kind === 'transfer' ? 'transfer' : (of.categoryIcon ?? 'tag')}
        tint={of.categoryColor ?? undefined}
      />
      <span className={styles.what}>
        {[of.categoryName, whereOf(of)].filter(Boolean).join(' · ')}
      </span>
      {year && <span>· {year}</span>}
    </span>
  )
}

/** "Automatic" on a payment confirmed by itself; noon goes without saying, any other time is named. */
export function AutomaticTag({ at }: { at: string }) {
  const { t } = useWords()
  return (
    <Tag tone="neutral">{t.recurring.automaticAt(at === NOON ? null : at)}</Tag>
  )
}

/** Payments on one day show its leaf once: whether the row above has the same day. */
export const sameDay = (above: string | undefined, day: string) => above === day

/** "Běžný účet → Spoření" for a transfer, otherwise the account. */
export function whereOf(
  of: Pick<RecurringOccurrence, 'accountName' | 'toAccountName'>,
) {
  return of.toAccountName
    ? `${of.accountName} → ${of.toAccountName}`
    : of.accountName
}

/** Months of recurring payments, with what can be done about each (R-16, R-30). */
export function Occurrences({
  items,
  today,
  dated = true,
  brief = false,
}: {
  items: RecurringOccurrence[]
  today: string
  /** Leave the leaf out under a heading that already says the day. */
  dated?: boolean
  /** Přehled: only confirming, the rest is on Plán. */
  brief?: boolean
}) {
  const { t, formatDayMonth, formatDayShort } = useWords()

  const toUndo = (result: Done) =>
    result.status === 'ok'
      ? { message: t.quickAdd.undone }
      : { message: result.message, problem: true }
  const { notify } = useQuickAdd()
  const [changing, setChanging] = useState<RecurringOccurrence | null>(null)
  const [pending, startTransition] = useTransition()

  const confirmed = (name: string, amount: string, transactionId: string) =>
    notify({
      message: t.quickAdd.saved(amount, name),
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
            ? t.recurring.skippedToast(item.name)
            : t.quickAdd.undone,
          undo: skipped ? async () => toUndo(await set(false)) : undefined,
        })
    })
  }

  return (
    <>
      <RowList>
        {items.map((item, i) => {
          const same = dated && sameDay(items[i - 1]?.dueOn, item.dueOn)
          const about = (
            <span className="sr-only">
              {t.recurring.about(
                item.name,
                formatDayMonth(item.dueOn as IsoDate),
              )}
            </span>
          )
          return (
            <li
              key={`${item.recurringId}:${item.month}`}
              className={same ? styles.same : undefined}
            >
              <Row
                lead={
                  !dated ? undefined : same ? (
                    <DateLeafGap />
                  ) : (
                    <DateLeaf
                      day={item.dueOn as IsoDate}
                      attention={waits(item)}
                    />
                  )
                }
                title={
                  <span className={styles.name}>
                    {item.name}
                    {item.automaticAt !== null ? (
                      <AutomaticTag at={item.automaticAt} />
                    ) : (
                      item.state !== 'planned' && (
                        <Tag tone={TONE[item.state]}>
                          {t.recurring[STATE[item.state]]}
                        </Tag>
                      )
                    )}
                  </span>
                }
                meta={
                  <RecurringAbout
                    of={item}
                    date={
                      dated
                        ? formatDayShort(
                            item.dueOn as IsoDate,
                            today as IsoDate,
                          )
                        : undefined
                    }
                    year={dated ? farYear(item.dueOn, today) : null}
                  />
                }
                trail={<RecurringAmount of={item} />}
                trailSub={
                  item.converted ? (
                    <>
                      ≈ <Money {...item.converted} />
                    </>
                  ) : undefined
                }
              />
              {item.state === 'due' && item.archived && (
                <p className={dated ? styles.archivedDated : styles.archived}>
                  {t.recurring.archived}
                </p>
              )}
              {(waits(item) || (!brief && item.state !== 'confirmed')) && (
                <div className={dated ? styles.actionsDated : styles.actions}>
                  {item.state === 'due' && !item.archived && (
                    <>
                      <ActionChip
                        className={styles.confirm}
                        disabled={pending}
                        onClick={() => confirm(item)}
                      >
                        {t.recurring.confirm}
                        {about}
                      </ActionChip>
                      {!brief && (
                        <ActionChip
                          disabled={pending}
                          onClick={() => setChanging(item)}
                        >
                          {t.recurring.other}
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
                        ? t.recurring.unskip
                        : t.recurring.skip}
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
        title={t.recurring.confirmTitle}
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
  const { t } = useWords()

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
        label={t.recurring.amount(item.currency)}
        value={amount}
        onValueChange={setAmount}
        error={errors.amount}
        autoComplete="off"
        data-autofocus=""
      />
      {crosses && (
        <AmountField
          label={t.quickAdd.toAmount(item.toCurrency!)}
          value={toAmount}
          onValueChange={setToAmount}
          error={errors.toAmount}
          autoComplete="off"
        />
      )}
      <DateField
        label={t.recurring.paidOn}
        value={date}
        max={today}
        onValueChange={setDate}
        error={errors.date}
      />
      <p className={styles.muted}>{t.recurring.onlyThisTime}</p>
      {message && <Banner tone="problem">{message}</Banner>}
      <Button type="submit" block busy={pending}>
        {t.recurring.confirm}
      </Button>
    </form>
  )
}
