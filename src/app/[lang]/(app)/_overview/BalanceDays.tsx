'use client'

import { useState, type PointerEvent } from 'react'
import type { DayBalance } from '@/server/money/everyday.ts'
import type { Currency } from '@/server/money/types.ts'
import { DayLine } from '@/ui/charts/DayLine.tsx'
import { dayPoints } from '@/ui/charts/smooth.ts'
import type { IsoDate } from '@/ui/format.ts'
import { useWords } from '#words'
import styles from './everyday.module.scss'

const percent = (share: number) => `${(share * 100).toFixed(2)}%`

/** From here on there is room for the first day's date before the line. */
const ROOM = 0.45

/**
 * The everyday balance by day (MON-110). Under it are the first day and today's change; while a
 * mouse points at a day, that day's change and balance.
 */
export function BalanceDays({
  days,
  count,
  currency,
}: {
  days: DayBalance[]
  /** How many days the drawing has; fewer `days` start later in it. */
  count: number
  currency: Currency
}) {
  const { t, formatDayAxis, formatDayMonth, formatDayShort, formatMoney } =
    useWords()
  const [pointed, setPointed] = useState<number | null>(null)

  const points = dayPoints(
    days.map((d) => d.minor),
    count,
  )
  const first = days[0]
  const now = days.at(-1)!
  const money = (minor: number) => formatMoney(minor, currency)
  const changeOf = ({ change }: DayBalance) =>
    change === null
      ? null
      : change === 0
        ? t.overview.noChange
        : formatMoney(change, currency, { signed: true })
  const place = (i: number) => ({
    left: percent(points[i].x),
    top: percent(points[i].y),
  })

  const date = formatDayAxis(first.day as IsoDate)
  const start = days.length < count ? t.overview.started(date) : date
  const beside = points[0].x >= ROOM
  const shown = pointed === null ? undefined : days[pointed]

  // A tap opens Accounts, so only a mouse can look around.
  const point = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const day = Math.round(((event.clientX - left) / width) * (count - 1))
    const i = day - (count - days.length)
    setPointed(i < 0 || i >= days.length ? null : i)
  }
  return (
    <div
      className={styles.days}
      onPointerMove={point}
      onPointerLeave={() => setPointed(null)}
    >
      <div className={styles.plot} aria-hidden="true">
        <DayLine
          points={points}
          tint="on-balance-trend"
          today={now.change !== 0}
        />
        {beside && (
          <span
            className={styles.start}
            style={{ right: percent(1 - points[0].x), top: place(0).top }}
          >
            {start}
          </span>
        )}
        <i className={styles.dot} style={place(days.length - 1)} />
        {pointed !== null && shown && (
          <>
            <i className={styles.guide} style={{ left: place(pointed).left }} />
            <i className={styles.dot} style={place(pointed)} />
          </>
        )}
      </div>
      {days.length > 1 && (
        <span className="sr-only">
          {t.overview.byDay(
            money(first.minor),
            formatDayMonth(first.day as IsoDate),
            money(now.minor),
          )}
        </span>
      )}
      <p className={styles.under}>
        {shown ? (
          <>
            <span>
              {formatDayShort(shown.day as IsoDate, now.day as IsoDate)}{' '}
              <b>{changeOf(shown)}</b>
            </span>
            <span>
              {t.overview.balance} <b>{money(shown.minor)}</b>
            </span>
          </>
        ) : (
          <>
            <span aria-hidden="true">{!beside && start}</span>
            {now.change !== null && (
              <span>
                {t.overview.today} <b>{changeOf(now)}</b>
              </span>
            )}
          </>
        )}
      </p>
    </div>
  )
}
