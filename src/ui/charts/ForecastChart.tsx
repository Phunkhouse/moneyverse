'use client'

import {
  useId,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { addDays } from '@/server/money/calendar.ts'
import { useWords } from '#words'
import type { Currency, IsoDate } from '../format.ts'
import { useWidth } from './Chart.tsx'
import { ChartEnds } from './ChartEnds.tsx'
import { costLabelStart, curveDays, topOf, valueOn } from './forecast.ts'
import { areaPath, curvesOf, linePath } from './worth.ts'
import chart from './Chart.module.scss'
import styles from './ForecastChart.module.scss'

/** How wide a letter of the labels is, about. */
const LETTER = 6.6

export type ForecastTone = 'early' | 'good' | 'close' | 'bad'

type Props = {
  label: string
  /** The round's first day. */
  from: IsoDate
  days: number
  /** 0 at the start, then what was spent by the end of each day so far. */
  spentByDay: number[]
  cost: number
  /** What the cost is of, such as "Yearly pass". */
  costName: string
  likely: { mid: number; low: number; high: number } | null
  tone: ForecastTone
  finished: boolean
  currency: Currency
}

/**
 * Spending over a round against the cost to beat (MON-125): a smooth line that never goes down, and
 * from today on the forecast in its likely range. Pointing, tapping or the arrow keys choose a day.
 */
export function ForecastChart({
  label,
  from,
  days,
  spentByDay,
  cost,
  costName,
  likely,
  tone,
  finished,
  currency,
}: Props) {
  const { formatMoney, formatDate, formatDayAxis, t } = useWords()
  const { ref, width } = useWidth()
  const tableId = useId()
  const [active, setActive] = useState<number | null>(null)
  const drawn = { days, spentByDay, cost, likely }
  const day = spentByDay.length - 1
  const large = width >= 620
  const height = large ? 260 : 210

  const top = topOf(drawn)
  const x = (at: number) => (at / days) * width
  const y = (minor: number) => height * (1 - minor / top)
  const through = curveDays(days, day)
  const line = curvesOf(through.map((d) => ({ x: x(d), y: y(spentByDay[d]) })))
  const floor = curvesOf(through.map((d) => ({ x: x(d), y: height })))
  const today = { x: x(day), y: y(spentByDay[day]) }

  const money = (minor: number) => formatMoney(minor, currency)
  const about = (minor: number) =>
    formatMoney(minor, currency, { decimals: 'never' })
  /** A day is counted from 1; 0 is the start of the first one. */
  const dateOf = (at: number) =>
    formatDate(addDays(from, Math.max(0, at - 1)) as IsoDate)
  const text = (at: number) => {
    const value = valueOn(drawn, at)
    if (!value) return null
    return 'spent' in value
      ? money(value.spent)
      : t.forecasts.likely(about(value.low), about(value.high))
  }

  const last = likely ? days : day
  const choose = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const at = Math.round(((event.clientX - box.left) / box.width) * days)
    setActive(Math.min(last, Math.max(Math.min(1, last), at)))
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const step = days > 62 ? 7 : 1
      const next =
        active === null
          ? day
          : active + (event.key === 'ArrowLeft' ? -step : step)
      setActive(Math.min(last, Math.max(Math.min(1, last), next)))
    } else if (event.key === 'Escape') setActive(null)
  }

  // On its line while nothing passes behind it, otherwise in the legend.
  const costText = `${costName} ${money(cost)}`
  const costAt = costLabelStart(drawn, {
    share: (costText.length * LETTER) / width,
    gap: 8 / width,
    today: !finished && day > 0,
  })
  const end = likely && {
    text: t.forecasts.about(about(likely.mid)),
    y: y(likely.mid) - 9,
  }
  const endFits =
    end &&
    large &&
    width - today.x > end.text.length * LETTER + 40 &&
    // Clear of the cost's line and of its label over it.
    (end.y - 14 > y(cost) || end.y < y(cost) - 26)

  const at = active === null ? 0 : active / days
  return (
    <div
      ref={ref}
      className={`${chart.frame} ${styles[tone]}`}
      tabIndex={0}
      role="group"
      aria-label={label}
      aria-describedby={tableId}
      onKeyDown={onKey}
      onBlur={() => setActive(null)}
    >
      <svg
        className={chart.chart}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        onPointerMove={choose}
        onPointerDown={choose}
        onPointerLeave={(event) =>
          event.pointerType === 'mouse' && setActive(null)
        }
      >
        {/* The whole drawing answers to the pointer, not only its lines. */}
        <rect width={width} height={height} fill="transparent" />
        <path className={styles.area} d={areaPath(line, floor)} />
        {likely && (
          <>
            <path
              className={styles.range}
              d={`M${today.x},${today.y}L${width},${y(likely.high)}V${y(likely.low)}Z`}
            />
            <path
              className={styles.forecast}
              d={`M${today.x},${today.y}L${width},${y(likely.mid)}`}
            />
          </>
        )}
        <path className={styles.floor} d={`M0,${height}H${width}`} />
        <path className={styles.cost} d={`M0,${y(cost)}H${width}`} />
        {!finished && day > 0 && (
          <path className={styles.today} d={`M${today.x},0V${height}`} />
        )}
        <path className={styles.line} d={linePath(line)} />
        {costAt !== null && (
          <text className={styles.label} x={costAt * width} y={y(cost) - 8}>
            {costText}
          </text>
        )}
        {end && endFits && (
          <text className={styles.label} x={width} y={end.y} textAnchor="end">
            {end.text}
          </text>
        )}
        {active !== null && (
          <path className={chart.crosshair} d={`M${x(active)},0V${height}`} />
        )}
      </svg>
      <div aria-hidden="true">
        <ChartEnds
          first={formatDayAxis(from)}
          last={formatDayAxis(addDays(from, days - 1) as IsoDate)}
          today={
            finished || day === 0
              ? undefined
              : { at: day / days, label: t.budgets.today }
          }
        />
      </div>
      <div className={styles.legend} aria-hidden="true">
        <span>
          <i className={styles.lineKey} />
          {t.forecasts.spent}
        </span>
        {likely && (
          <>
            <span>
              <i className={styles.forecastKey} />
              {t.forecasts.forecast}
            </span>
            <span>
              <i className={styles.rangeKey} />
              {t.forecasts.range}
            </span>
          </>
        )}
        {costAt === null && (
          <span>
            <i className={styles.costKey} />
            {costText}
          </span>
        )}
      </div>
      <div
        role="status"
        className={
          active === null
            ? 'sr-only'
            : `${chart.tip} ${at > 0.5 ? chart.tipLeft : ''}`
        }
        style={{ '--at': at } as CSSProperties}
      >
        {active !== null && (
          <>
            <b>{dateOf(active)}</b>
            <span className={chart.tipRow}>
              <span>
                {active > day ? t.forecasts.range : t.forecasts.spent}
              </span>
              <span>{text(active)}</span>
            </span>
          </>
        )}
      </div>
      <div className="sr-only">
        <table id={tableId}>
          <caption>{`${label}. ${costText}.`}</caption>
          <thead>
            <tr>
              <th scope="col">{t.forecasts.day}</th>
              <th scope="col">{t.forecasts.spent}</th>
            </tr>
          </thead>
          <tbody>
            {[...through.filter((d) => d > 0), ...(likely ? [days] : [])].map(
              (d) => (
                <tr key={d}>
                  <th scope="row">{dateOf(d)}</th>
                  <td>{text(d)}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
