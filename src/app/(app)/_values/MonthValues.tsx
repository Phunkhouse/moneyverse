'use client'

import { useState, useTransition } from 'react'
import type { MonthValuesData } from '@/app/_lib/money.ts'
import { firstDayOf, lastDayOf } from '@/server/money/calendar.ts'
import {
  formatAmount,
  formatDayMonth,
  formatMoney,
  formatMonthLong,
  formatMonthName,
  type IsoDate,
} from '@/ui/format.ts'
import {
  AmountField,
  Banner,
  Button,
  ChoiceChips,
  Note,
  Sheet,
  SpotIcon,
  Tag,
} from '@/ui/kit/index.ts'
import { ClockIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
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
  variant?: 'primary' | 'ghost'
  /** Which month the sheet opens on; last month by default (its values are due first). */
  month?: string
}

/** A button that opens the monthly values sheet (W-5, AC-6), with Undo after saving. */
export function MonthValuesButton({
  data,
  label = cs.values.enter,
  variant = 'ghost',
  month,
}: Props) {
  const [open, setOpen] = useState(false)
  const { notify } = useQuickAdd()
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={cs.values.title}>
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
                      ? { message: cs.quickAdd.undone }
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
  const [month, setMonth] = useState(initialMonth)
  const [typed, setTyped] = useState<
    Record<string, Record<string, number | null>>
  >({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (data.accounts.length === 0) return <Note>{cs.values.none}</Note>

  const monthName = formatMonthName(month)
  const accounts = data.accounts.filter((a) => a.values[month] !== undefined)
  const valueOf = (accountId: string) => typed[month]?.[accountId] ?? null

  // Entered now or before; text that is not an amount (NaN) does not count.
  const done = accounts.filter((a) => {
    const value = valueOf(a.id)
    return value === null
      ? a.values[month].stored !== null
      : !Number.isNaN(value)
  }).length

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
        message: cs.values.saved(result.saved, monthName),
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
      <p className={styles.muted}>{cs.values.intro}</p>
      <ChoiceChips
        label={cs.values.month}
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
                {cs.values.endOf(
                  formatDayMonth(lastDayOf(month, data.monthStart) as IsoDate),
                )}
              </b>
              {cs.values.dueFrom(
                formatDayMonth(
                  firstDayOf(data.months[1], data.monthStart) as IsoDate,
                ),
              )}
            </>
          ) : (
            <>
              <b>{cs.values.running(monthName)}</b>
              {cs.values.runningHint}
            </>
          )}
        </p>
      </div>
      <ul className={styles.accounts}>
        {accounts.map((account, index) => (
          <li key={`${month}-${account.id}`}>
            <SpotIcon name={account.icon} tint={account.color} />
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
              hint={lastValue(account, month)}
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
      {message && <Banner tone="problem">{message}</Banner>}
      <div className={styles.foot}>
        <p className={styles.progress}>
          {cs.values.progress(done, accounts.length)}
        </p>
        <Button type="submit" block busy={pending}>
          {cs.values.save(monthName)}
        </Button>
      </div>
    </form>
  )
}

/** The value that counts for the month so far, and where it comes from. */
function lastValue(
  { values, currency }: MonthValuesData['accounts'][number],
  month: string,
) {
  const { stored, shown, from } = values[month]
  const value = formatMoney(shown, currency)
  if (stored !== null) return cs.values.stored(value)
  if (from === null) return cs.values.openingValue(value)
  return cs.values.last(
    // The year only where it is another one.
    from.slice(0, 4) === month.slice(0, 4)
      ? formatMonthName(from)
      : formatMonthLong(from),
    value,
  )
}
