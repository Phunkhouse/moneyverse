'use client'

import { useRef, useState, useTransition } from 'react'
import { flushSync } from 'react-dom'
import type { MonthValuesData } from '@/app/_lib/money.ts'
import { firstDayOf, lastDayOf } from '@/server/money/calendar.ts'
import type { IsoDate } from '@/ui/format.ts'
import {
  AmountField,
  Banner,
  Button,
  ChoiceChips,
  Note,
  Sheet,
  AccountMark,
  Tag,
} from '@/ui/kit/index.ts'
import { ClockIcon, EditIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import type { Words } from '@/ui/words.ts'
import {
  saveMonthValuesAction,
  undoMonthValuesAction,
  type ValuesUndo,
} from './actions.ts'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import styles from './values.module.scss'

type Props = {
  data: MonthValuesData
  label?: string
  variant?: 'primary' | 'pill'
  /** Which month the sheet opens on; last month by default (its values are due first). */
  month?: string
}

/** A button that opens the monthly values sheet (W-5, AC-6), with Undo after saving. */
export function MonthValuesButton({
  data,
  label,
  variant = 'pill',
  month,
}: Props) {
  const { t } = useWords()

  const [open, setOpen] = useState(false)
  const { notify } = useQuickAdd()
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        {variant === 'pill' && <EditIcon />}
        {label ?? t.values.enter}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t.values.title}>
        <MonthValuesForm
          data={data}
          initialMonth={month ?? data.months[0]}
          onSaved={({ message, undo }) => {
            setOpen(false)
            notify({
              message,
              undo: undo
                ? async () => {
                    const result = await undoMonthValuesAction(undo)
                    return result.status === 'ok'
                      ? { message: t.quickAdd.undone }
                      : { message: result.message, problem: true }
                  }
                : undefined,
            })
          }}
        />
      </Sheet>
    </>
  )
}

function MonthValuesForm({
  data,
  initialMonth,
  onSaved,
}: {
  data: MonthValuesData
  initialMonth: string
  onSaved: (notice: { message: string; undo?: ValuesUndo }) => void
}) {
  const words = useWords()
  const { t, formatMonthName, formatDayMonth, formatAmount } = words

  const [month, setMonth] = useState(initialMonth)
  const [typed, setTyped] = useState<
    Record<string, Record<string, number | null>>
  >({})
  /** Accounts not due that the user wants to enter anyway. */
  const [added, setAdded] = useState<string[]>([])
  const list = useRef<HTMLUListElement>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (data.accounts.length === 0) return <Note>{t.values.none}</Note>

  const monthName = formatMonthName(month)
  const open = data.accounts.filter((a) => a.values[month] !== undefined)
  const asked = open.filter(
    (a) =>
      a.values[month].due ||
      a.values[month].stored !== null ||
      added.includes(a.id),
  )
  // With nothing due, the sheet was opened to enter something anyway.
  const accounts = asked.length > 0 ? asked : open
  const rest = open.filter((a) => !accounts.includes(a))
  const valueOf = (accountId: string) => typed[month]?.[accountId] ?? null

  // Entered now or before; text that is not an amount (NaN) does not count.
  const done = accounts.filter((a) => {
    const value = valueOf(a.id)
    return value === null
      ? a.values[month].stored !== null
      : !Number.isNaN(value)
  }).length

  /** Moves an account among the fields and into its own, as its button goes away. */
  function add(accountId: string) {
    flushSync(() => setAdded((all) => [...all, accountId]))
    list.current
      ?.querySelector<HTMLInputElement>(`[data-account="${accountId}"] input`)
      ?.focus()
  }

  // The other month starts without this one's errors, and without text that is not an amount: the
  // field could not show it again, yet it would stop the save.
  function switchMonth(next: string) {
    setTyped((all) => ({
      ...all,
      [month]: Object.fromEntries(
        Object.entries(all[month] ?? {}).filter(
          ([, value]) => !Number.isNaN(value),
        ),
      ),
    }))
    setErrors({})
    setMessage(null)
    setMonth(next)
  }

  function save() {
    const entries = accounts.map((a) => ({
      accountId: a.id,
      // As plain text: the server parses and checks it into minor units.
      value: String(valueOf(a.id) ?? ''),
    }))
    setMessage(null)
    startTransition(async () => {
      const result = await saveMonthValuesAction(month, entries)
      if (result.status === 'error') {
        setErrors(result.fields ?? {})
        setMessage(result.fields ? null : result.message)
        return
      }
      onSaved({
        message: t.values.saved(result.saved, monthName),
        undo: result.saved > 0 ? result.undo : undefined,
      })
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
      <p className={styles.muted}>{t.values.intro}</p>
      <ChoiceChips
        label={t.values.month}
        hideLabel
        options={data.months.map((m) => ({
          value: m,
          label: formatMonthName(m),
        }))}
        value={month}
        onValueChange={switchMonth}
      />
      <div className={styles.period}>
        <ClockIcon />
        <p>
          {month === data.months[0] ? (
            <>
              <b>
                {t.values.endOf(
                  formatDayMonth(lastDayOf(month, data.monthStart) as IsoDate),
                )}
              </b>
              {t.values.dueFrom(
                formatDayMonth(
                  firstDayOf(data.months[1], data.monthStart) as IsoDate,
                ),
              )}
            </>
          ) : (
            <>
              <b>{t.values.running(monthName)}</b>
              {t.values.runningHint}
            </>
          )}
        </p>
      </div>
      <ul className={styles.accounts} ref={list}>
        {accounts.map((account, index) => (
          <li key={`${month}-${account.id}`} data-account={account.id}>
            <AccountMark account={account} />
            <AmountField
              inline
              className={styles.field}
              label={
                <>
                  {account.name}
                  {account.currency !== 'CZK' && (
                    <>
                      {' '}
                      <Tag>{account.currency}</Tag>
                    </>
                  )}
                </>
              }
              hint={lastValue(words, account, month)}
              error={errors[account.id]}
              autoComplete="off"
              placeholder={formatAmount(account.values[month].shown)}
              value={valueOf(account.id)}
              onValueChange={(next) =>
                setTyped((all) => ({
                  ...all,
                  [month]: { ...all[month], [account.id]: next },
                }))
              }
              data-autofocus={index === 0 ? '' : undefined}
            />
          </li>
        ))}
      </ul>
      {rest.length > 0 && (
        <section className={styles.rest}>
          <h3>{t.values.notDue}</h3>
          <ul className={styles.accounts}>
            {rest.map((account) => (
              <li key={account.id}>
                <AccountMark account={account} />
                <div className={styles.field}>
                  <span className={styles.name}>{account.name}</span>
                  <p className={styles.muted}>{whenDue(words, account)}</p>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => add(account.id)}
                  aria-label={t.values.enterNowFor(account.name)}
                >
                  {t.values.enterNow}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {message && <Banner tone="problem">{message}</Banner>}
      <div className={styles.foot}>
        <p className={styles.progress}>
          {t.values.progress(done, accounts.length)}
        </p>
        <Button type="submit" block busy={pending}>
          {t.values.save(monthName)}
        </Button>
      </div>
    </form>
  )
}

/** "Pololetně · další za květen 2027" */
function whenDue(
  { t, formatMonthLong }: Words,
  { reminder, next }: MonthValuesData['accounts'][number],
) {
  return next === null
    ? t.values.reminder.none
    : `${t.values.reminder.names[reminder]} · ${t.values.reminder.next(formatMonthLong(next))}`
}

/** The value that counts for the month so far, and where it comes from. */
function lastValue(
  { t, formatMoney, formatMonthName, formatMonthLong }: Words,
  { values, currency }: MonthValuesData['accounts'][number],
  month: string,
) {
  const { stored, shown, from } = values[month]
  const value = formatMoney(shown, currency)
  if (stored !== null) return t.values.stored(value)
  if (from === null) return t.values.openingValue(value)
  return t.values.last(
    // The year only where it is another one.
    from.slice(0, 4) === month.slice(0, 4)
      ? formatMonthName(from)
      : formatMonthLong(from),
    value,
  )
}
