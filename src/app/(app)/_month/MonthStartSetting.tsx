'use client'

import { useState, useTransition } from 'react'
import {
  daysBetween,
  firstDayOf,
  lastDayOf,
  addMonths,
  monthOf,
} from '@/server/money/calendar.ts'
import {
  CALENDAR_MONTH,
  LAST_DAY,
  type Day,
  type MonthStart,
} from '@/server/money/types.ts'
import {
  formatDayMonth,
  formatMonthName,
  formatPeriod,
  type IsoDate,
} from '@/ui/format.ts'
import {
  Banner,
  Button,
  ChoiceCards,
  ChoiceChips,
  Note,
  Sheet,
} from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { setMonthStartAction } from './actions.ts'
import styles from './month.module.scss'

type Props = { monthStart: MonthStart; today: Day }

const nameOf = (start: MonthStart) =>
  start === CALENDAR_MONTH
    ? cs.month.calendar
    : start === LAST_DAY
      ? cs.month.fromLast
      : cs.month.from(start)

/** The row in the settings with the month's start, and the sheet that changes it (R-31). */
export function MonthStartSetting({ monthStart, today }: Props) {
  const [open, setOpen] = useState(false)
  const { notify } = useQuickAdd()
  return (
    <div className={styles.row}>
      <p>
        {cs.month.title}
        <span>{nameOf(monthStart)}</span>
      </p>
      <Button
        variant="ghost"
        onClick={() => setOpen(true)}
        aria-label={cs.month.changeLabel}
      >
        {cs.month.change}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={cs.month.title}>
        <MonthStartForm
          monthStart={monthStart}
          today={today}
          onSaved={(saved) => {
            setOpen(false)
            if (saved === monthStart) return
            notify({
              message: cs.month.saved(nameOf(saved)),
              undo: async () => {
                const result = await setMonthStartAction(monthStart)
                return result.status === 'ok'
                  ? { message: cs.quickAdd.undone }
                  : { message: result.message, problem: true }
              },
            })
          }}
        />
      </Sheet>
    </div>
  )
}

/** The 1st is the calendar month, a choice of its own. */
const DAYS = [...Array.from({ length: 27 }, (_, i) => i + 2), LAST_DAY].map(
  (day) => ({
    value: String(day),
    label: day === LAST_DAY ? cs.month.lastDay : `${day}.`,
  }),
)

function MonthStartForm({
  monthStart,
  today,
  onSaved,
}: Props & { onSaved: (saved: MonthStart) => void }) {
  const [kind, setKind] = useState<'calendar' | 'day'>(
    monthStart === CALENDAR_MONTH ? 'calendar' : 'day',
  )
  const [day, setDay] = useState(
    monthStart === CALENDAR_MONTH ? '' : String(monthStart),
  )
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const chosen =
    kind === 'calendar' ? CALENDAR_MONTH : day === '' ? null : Number(day)

  function save() {
    if (chosen === null) {
      setMessage(cs.month.dayMissing)
      return
    }
    setMessage(null)
    startTransition(async () => {
      const result = await setMonthStartAction(chosen)
      if (result.status === 'error') setMessage(result.message)
      else onSaved(chosen)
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
      <p className={styles.muted}>{cs.month.intro}</p>
      <ChoiceCards
        label={cs.month.starts}
        value={kind}
        onValueChange={(next) => {
          setKind(next)
          setMessage(null)
        }}
        options={[
          {
            value: 'calendar',
            label: cs.month.calendar,
            hint: cs.month.calendarHint,
          },
          { value: 'day', label: cs.month.setDay, hint: cs.month.setDayHint },
        ]}
      />
      {kind === 'day' && (
        <>
          <ChoiceChips
            label={cs.month.startsOn}
            options={DAYS}
            value={day}
            onValueChange={(next) => {
              setDay(next)
              setMessage(null)
            }}
          />
          <Note>{cs.month.weekend}</Note>
        </>
      )}
      {chosen !== null && <Preview monthStart={chosen} today={today} />}
      {message && <Banner tone="problem">{message}</Banner>}
      <Button type="submit" block busy={pending}>
        {cs.common.save}
      </Button>
    </form>
  )
}

/** The month that is running now if this start is saved, and when the next one begins. */
function Preview({ monthStart, today }: Props) {
  const month = monthOf(today, monthStart)
  const first = firstDayOf(month, monthStart)
  const last = lastDayOf(month, monthStart)
  const all = daysBetween(first, last) + 1
  const now = daysBetween(first, today) + 1
  return (
    <div className={styles.preview}>
      <p>{cs.month.current(formatMonthName(month))}</p>
      <b>{formatPeriod(first as IsoDate, last as IsoDate)}</b>
      <div className={styles.bar} aria-hidden="true">
        <i style={{ width: `${(now / all) * 100}%` }} />
      </div>
      <p>{cs.month.dayOf(now, all)}</p>
      <p>
        {cs.month.valuesFrom(
          formatDayMonth(
            firstDayOf(addMonths(month, 1), monthStart) as IsoDate,
          ),
        )}
      </p>
    </div>
  )
}
