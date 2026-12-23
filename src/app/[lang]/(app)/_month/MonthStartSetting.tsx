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
import type { IsoDate } from '@/ui/format.ts'
import {
  Banner,
  Button,
  ChoiceCards,
  ChoiceChips,
  Note,
  Sheet,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import type { Messages } from '@/ui/messages/index.ts'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { setMonthStartAction } from './actions.ts'
import styles from './month.module.scss'

type Props = { monthStart: MonthStart; today: Day }

const nameOf = (t: Messages, start: MonthStart) =>
  start === CALENDAR_MONTH
    ? t.month.calendar
    : start === LAST_DAY
      ? t.month.fromLast
      : t.month.from(start)

/** The row in the settings with the month's start, and the sheet that changes it (R-31). */
export function MonthStartSetting({ monthStart, today }: Props) {
  const { t } = useWords()

  const [open, setOpen] = useState(false)
  const { notify } = useQuickAdd()
  return (
    <div className={styles.row}>
      <p>
        {t.month.title}
        <span>{nameOf(t, monthStart)}</span>
      </p>
      <Button
        variant="ghost"
        onClick={() => setOpen(true)}
        aria-label={t.month.changeLabel}
      >
        {t.month.change}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t.month.title}>
        <MonthStartForm
          monthStart={monthStart}
          today={today}
          onSaved={(saved) => {
            setOpen(false)
            if (saved === monthStart) return
            notify({
              message: t.month.saved(nameOf(t, saved)),
              undo: async () => {
                const result = await setMonthStartAction(monthStart)
                return result.status === 'ok'
                  ? { message: t.quickAdd.undone }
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
const DAYS = [...Array.from({ length: 27 }, (_, i) => i + 2), LAST_DAY]

function MonthStartForm({
  monthStart,
  today,
  onSaved,
}: Props & { onSaved: (saved: MonthStart) => void }) {
  const { t } = useWords()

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
      setMessage(t.month.dayMissing)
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
      <p className={styles.muted}>{t.month.intro}</p>
      <ChoiceCards
        label={t.month.starts}
        value={kind}
        onValueChange={(next) => {
          setKind(next)
          setMessage(null)
        }}
        options={[
          {
            value: 'calendar',
            label: t.month.calendar,
            hint: t.month.calendarHint,
          },
          { value: 'day', label: t.month.setDay, hint: t.month.setDayHint },
        ]}
      />
      {kind === 'day' && (
        <>
          <ChoiceChips
            label={t.month.startsOn}
            options={DAYS.map((day) => ({
              value: String(day),
              label: day === LAST_DAY ? t.month.lastDay : t.month.day(day),
            }))}
            value={day}
            onValueChange={(next) => {
              setDay(next)
              setMessage(null)
            }}
          />
          <Note>{t.month.weekend}</Note>
        </>
      )}
      {chosen !== null && <Preview monthStart={chosen} today={today} />}
      {message && <Banner tone="problem">{message}</Banner>}
      <Button type="submit" block busy={pending}>
        {t.common.save}
      </Button>
    </form>
  )
}

/** The month that is running now if this start is saved, and when the next one begins. */
function Preview({ monthStart, today }: Props) {
  const { t, formatMonthName, formatPeriod, formatDayMonth } = useWords()

  const month = monthOf(today, monthStart)
  const first = firstDayOf(month, monthStart)
  const last = lastDayOf(month, monthStart)
  const all = daysBetween(first, last) + 1
  const now = daysBetween(first, today) + 1
  return (
    <div className={styles.preview}>
      <p>{t.month.current(formatMonthName(month))}</p>
      <b>{formatPeriod(first as IsoDate, last as IsoDate)}</b>
      <div className={styles.bar} aria-hidden="true">
        <i style={{ width: `${(now / all) * 100}%` }} />
      </div>
      <p>{t.month.dayOf(now, all)}</p>
      <p>
        {t.month.valuesFrom(
          formatDayMonth(
            firstDayOf(addMonths(month, 1), monthStart) as IsoDate,
          ),
        )}
      </p>
    </div>
  )
}
