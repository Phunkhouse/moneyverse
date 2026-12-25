'use client'

import type { CSSProperties } from 'react'
import {
  addMonths,
  daysBetween,
  firstDayOf,
  lastDayOf,
  monthOf,
} from '@/server/money/calendar.ts'
import {
  CALENDAR_MONTH,
  type Day,
  type MonthStart,
} from '@/server/money/types.ts'
import type { IsoDate } from '@/ui/format.ts'
import { useWords } from '#words'
import styles from './month.module.scss'

/** The month that runs today, as a band over the two calendar months it can reach into. */
export function MonthBand({
  monthStart,
  today,
}: {
  monthStart: MonthStart
  today: Day
}) {
  const { t, formatDayAxis, formatDayMonth, formatMonthName, formatPeriod } =
    useWords()

  const month = monthOf(today, monthStart)
  const first = firstDayOf(month, monthStart) as IsoDate
  const last = lastDayOf(month, monthStart) as IsoDate
  const calendar = first.slice(0, 7)
  const months = [calendar, addMonths(calendar, 1)].map((name) => ({
    name,
    days:
      daysBetween(
        firstDayOf(name, CALENDAR_MONTH),
        lastDayOf(name, CALENDAR_MONTH),
      ) + 1,
  }))
  const all = months[0].days + months[1].days
  const from = daysBetween(firstDayOf(calendar, CALENDAR_MONTH), first)
  const share = (days: number) => `${(days / all) * 100}%`
  return (
    <div
      role="img"
      aria-label={t.month.band(
        formatPeriod(first, last),
        formatDayMonth(today as IsoDate),
      )}
      className={styles.band}
      style={
        {
          '--from': share(from),
          '--days': share(daysBetween(first, last) + 1),
          '--today': share(from + daysBetween(first, today) + 0.5),
        } as CSSProperties
      }
    >
      <span className={styles.today}>{t.month.today}</span>
      <div className={styles.track}>
        {months.map(({ name, days }) => (
          <i key={name} style={{ flexGrow: days }} />
        ))}
        <div className={styles.running}>
          <b>{Number(first.slice(8))}</b>
          <span>
            {formatDayAxis(first)} – {formatDayAxis(last)}
          </span>
        </div>
      </div>
      <div className={styles.months}>
        {months.map(({ name, days }) => (
          <span key={name} style={{ flexGrow: days }}>
            {formatMonthName(name)}
          </span>
        ))}
      </div>
    </div>
  )
}
