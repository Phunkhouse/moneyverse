'use client'

import { useId, type KeyboardEvent, type PointerEvent } from 'react'
import { useWords } from '#words'
import { formatMonthNumeric, type Currency, type IsoDate } from '../format.ts'
import type { Tint } from '../kit/Card.tsx'
import { useWidth } from './Chart.tsx'
import { nearestIndex } from './scale.ts'
import {
  areaPath,
  curvesOf,
  dateTicks,
  linePath,
  lineRange,
  placeNames,
  stack,
  ticksWithin,
  type Layer,
} from './worth.ts'
import chart from './Chart.module.scss'
import styles from './WorthGraph.module.scss'

const LEFT = 56
const TOP = 8
const BOTTOM = 26

export type WorthLayer = Layer & { color: Tint }

type Props = {
  label: string
  days: IsoDate[]
  total: number[]
  /** Every account from the bottom up, or nothing for net worth as one line. */
  layers?: WorthLayer[]
  /** The layer that stands out from the others. */
  picked?: string | null
  currency: Currency
  /** The point looked at; the amounts beside the graph follow it. */
  active: number | null
  onActive: (index: number | null) => void
}

/**
 * Net worth over a period as one smooth line, or as tinted layers of accounts (MON-119). Pointing,
 * tapping or the arrow keys choose a day; a hidden table has every value.
 */
export function WorthGraph({
  label,
  days,
  total,
  layers,
  picked = null,
  currency,
  active,
  onActive,
}: Props) {
  const { formatCompact, formatMoney, formatDate, formatDayAxis, t, ...f } =
    useWords()
  const { ref, width } = useWidth()
  const tableId = useId()
  const large = width > 560
  const plot = large ? 262 : 182
  const height = TOP + plot + BOTTOM

  const first = Date.parse(days[0])
  const length = Date.parse(days.at(-1)!) - first
  const across = (share: number) => LEFT + share * (width - LEFT)
  const xs = days.map((day) => across((Date.parse(day) - first) / length))
  const stacked = layers && stack(layers)
  const range = stacked ? stacked.range : lineRange(total)
  const y = (value: number) =>
    TOP + (plot * (range[1] - value)) / (range[1] - range[0])
  const pointsOf = (values: number[]) =>
    values.map((value, i) => ({ x: xs[i], y: y(value) }))

  const choose = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    onActive(nearestIndex(xs, ((event.clientX - box.left) / box.width) * width))
  }
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const next =
        (active ?? days.length) + (event.key === 'ArrowLeft' ? -1 : 1)
      onActive(Math.min(days.length - 1, Math.max(0, next)))
    } else if (event.key === 'Escape') onActive(null)
  }

  const ticks = ticksWithin(range, large ? 5 : 4)
  // "1.3m" twice would say nothing: as many decimals as tell them apart.
  const digits =
    [1, 2].find(
      (n) =>
        new Set(ticks.map((tick) => formatCompact(tick, currency, n))).size ===
        ticks.length,
    ) ?? 3
  const line = curvesOf(pointsOf(total))
  const floor = pointsOf(total.map(() => range[0]))
  const dates = dateTicks(days, large ? 7 : 4)
  const longAgo = length > 400 * 86_400_000
  const dateText = (day: IsoDate, month: boolean) =>
    !month
      ? formatDayAxis(day)
      : longAgo
        ? formatMonthNumeric(day.slice(0, 7))
        : f.formatMonthShort(day.slice(0, 7))
  const colorOf = (id: string) =>
    `var(--${layers!.find((layer) => layer.id === id)!.color})`
  const quiet = (id: string) => picked !== null && picked !== id
  const money = (minor: number | null) =>
    minor === null ? '—' : formatMoney(minor, currency)

  return (
    <div
      ref={ref}
      className={chart.frame}
      tabIndex={0}
      role="group"
      aria-label={label}
      aria-describedby={tableId}
      onKeyDown={onKey}
      onBlur={() => onActive(null)}
    >
      <svg
        className={chart.chart}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        onPointerMove={choose}
        onPointerDown={choose}
        onPointerLeave={(event) =>
          event.pointerType === 'mouse' && onActive(null)
        }
      >
        {/* The whole drawing answers to the pointer, not only its marks. */}
        <rect width={width} height={height} fill="transparent" />
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              className={tick === 0 ? chart.base : chart.grid}
              x1={LEFT}
              x2={width}
              y1={y(tick)}
              y2={y(tick)}
            />
            <text x={LEFT - 6} y={y(tick) + 4} textAnchor="end">
              {formatCompact(tick, currency, digits)}
            </text>
          </g>
        ))}
        {dates.map(({ day, at, month }) => {
          const text = dateText(day, month)
          const half = text.length * 3.3
          return (
            <text
              key={day}
              x={Math.max(LEFT + half, Math.min(width - half, across(at)))}
              y={height - 6}
              textAnchor="middle"
            >
              {text}
            </text>
          )
        })}
        {stacked ? (
          <>
            {stacked.bands.map((band) => {
              const { id, from, to } = band
              const outer = curvesOf(pointsOf(band.outer), from, to)
              const inner = curvesOf(pointsOf(band.inner), from, to)
              const state =
                picked === id ? styles.picked : quiet(id) ? styles.quiet : ''
              return (
                <g
                  key={`${id}-${band.below}-${from}`}
                  className={`${styles.layer} ${state}`}
                  style={{ color: colorOf(id) }}
                >
                  <path className={styles.tint} d={areaPath(outer, inner)} />
                  <path className={styles.line} d={linePath(outer)} />
                </g>
              )
            })}
            {placeNames(stacked.bands, xs, y).map((name) => (
              <text
                key={`${name.id}-${name.y}`}
                className={`${styles.name} ${quiet(name.id) ? styles.quietName : ''}`}
                x={name.x}
                y={name.y + 4.5}
                textAnchor="end"
              >
                {name.name}
              </text>
            ))}
          </>
        ) : (
          <g className={styles.layer} style={{ color: 'var(--worth-line)' }}>
            <path className={styles.tint} d={areaPath(line, curvesOf(floor))} />
            <path className={styles.line} d={linePath(line)} />
          </g>
        )}
        {active !== null && (
          <>
            <line
              className={chart.crosshair}
              x1={xs[active]}
              x2={xs[active]}
              y1={TOP}
              y2={TOP + plot}
            />
            {!stacked && (
              <circle
                className={styles.spot}
                cx={xs[active]}
                cy={y(total[active])}
                r={5}
              />
            )}
          </>
        )}
      </svg>
      <div role="status" className="sr-only">
        {active !== null &&
          `${formatDate(days[active])}: ${money(total[active])}`}
      </div>
      <div className="sr-only">
        <table id={tableId}>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">{t.charts.worth.dayColumn}</th>
              <th scope="col">{t.charts.netWorth}</th>
              {layers?.map((layer) => (
                <th key={layer.id} scope="col">
                  {layer.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((day, i) => (
              <tr key={day}>
                <th scope="row">{formatDate(day)}</th>
                <td>{money(total[i])}</td>
                {layers?.map((layer) => (
                  <td key={layer.id}>{money(layer.values[i])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
