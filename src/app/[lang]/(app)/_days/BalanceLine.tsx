'use client'

import { useState, type PointerEvent } from 'react'
import type { DayBalance } from '@/server/money/by-day.ts'
import type { Currency } from '@/server/money/types.ts'
import { DayLine, type LineTint } from '@/ui/charts/DayLine.tsx'
import { dayPoints } from '@/ui/charts/smooth.ts'
import type { IsoDate } from '@/ui/format.ts'
import { useWords } from '#words'
import styles from './balance-line.module.scss'

const percent = (share: number) => `${(share * 100).toFixed(2)}%`

/** From here on there is room for the first day's date before the line. */
const ROOM = 0.45

/**
 * A balance by day, as a smooth line (MON-110). Under it are the first day and a change; while a
 * mouse points at a day, that day's change and balance.
 */
export function BalanceLine({
  days,
  count,
  currency,
  tint = 'on-balance-trend',
  byMonth = false,
  whole = false,
}: {
  days: DayBalance[]
  /** How many days the drawing has; fewer `days` start later in it. */
  count: number
  currency: Currency
  tint?: LineTint
  /** Each of `days` stands for its month. */
  byMonth?: boolean
  /** The change since the first day instead of today's. */
  whole?: boolean
}) {
  const {
    t,
    formatDayAxis,
    formatDayMonth,
    formatDayShort,
    formatMoney,
    formatMonthLong,
  } = useWords()
  const [pointed, setPointed] = useState<number | null>(null)

  const points = dayPoints(
    days.map((d) => d.minor),
    count,
  )
  const first = days[0]
  const now = days.at(-1)!
  const money = (minor: number) => formatMoney(minor, currency)
  const changeText = (change: number | null) =>
    change === null
      ? null
      : change === 0
        ? t.overview.noChange
        : formatMoney(change, currency, { signed: true })
  const place = (i: number) => ({
    left: percent(points[i].x),
    top: percent(points[i].y),
  })

  const monthOf = ({ day }: DayBalance) => formatMonthLong(day.slice(0, 7))
  const date = byMonth ? monthOf(first) : formatDayAxis(first.day as IsoDate)
  const start = days.length < count ? t.overview.started(date) : date
  const beside = days.length > 1 && points[0].x >= ROOM
  const shown = pointed === null ? undefined : days[pointed]

  // On Overview a tap opens Accounts, so only a mouse can look around.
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
        <DayLine points={points} tint={tint} />
        {beside && (
          <span
            className={styles.start}
            style={{ right: percent(1 - points[0].x), top: place(0).top }}
          >
            {start}
          </span>
        )}
        {pointed !== null && shown && (
          <>
            <i className={styles.guide} style={{ left: place(pointed).left }} />
            <i className={styles.dot} style={place(pointed)} />
          </>
        )}
      </div>
      {days.length > 1 && (
        <span className="sr-only">
          {(byMonth ? t.overview.byMonth : t.overview.byDay)(
            money(first.minor),
            byMonth ? date : formatDayMonth(first.day as IsoDate),
            money(now.minor),
          )}
        </span>
      )}
      <p className={styles.under}>
        {shown ? (
          <>
            <span>
              {byMonth
                ? monthOf(shown)
                : formatDayShort(shown.day as IsoDate, now.day as IsoDate)}{' '}
              <b>{changeText(shown.change)}</b>
            </span>
            <span>
              {t.overview.balance} <b>{money(shown.minor)}</b>
            </span>
          </>
        ) : (
          <>
            <span aria-hidden="true">{!beside && start}</span>
            {whole
              ? days.length > 1 && <b>{changeText(now.minor - first.minor)}</b>
              : now.change !== null && (
                  <span>
                    {t.overview.today} <b>{changeText(now.change)}</b>
                  </span>
                )}
          </>
        )}
      </p>
    </div>
  )
}
