'use client'

// Own SVG charts (ADR 0002): line, area, columns and stacked columns, drawn at the container's true
// pixel width. Exact values on hover, tap or arrow keys, with a crosshair and a tooltip (AC-7);
// a visually hidden table gives screen readers every value.
import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { useWords } from '#words'
import type { Currency } from '../format.ts'
import { FoldRow } from '../kit/FoldRow.tsx'
import { axisRange, nearestIndex, niceTicks } from './scale.ts'
import styles from './Chart.module.scss'

export type Series = {
  name: string
  /** A CSS colour, usually a series token such as `var(--s1)`. */
  color: string
  /** Minor units per label; null where there is no value (before an account opened). */
  values: (number | null)[]
  /**
   * Fills under the line in this CSS colour. Such a line is the chart's main one, so it is also
   * drawn thinner, with a spot on its last value.
   */
  area?: string
}

type Common = {
  /** Short axis labels ("lis"), one per point. */
  labels: string[]
  /** Full labels for the tooltip and table ("Listopad 2026"). */
  tipLabels: string[]
  currency: Currency
  /** The chart's accessible name. */
  label: string
  height?: number
}

/** The radius of the spot behind an area line's last value. */
const SPOT = 16

const PAD = { left: 56, right: 12, top: 14, bottom: 26 }

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(340)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.max(200, Math.round(entry.contentRect.width)))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return { ref, width }
}

/** Which point is active: from the pointer, a tap, or the arrow keys. */
function useActive(count: number, xs: number[]) {
  const [active, setActive] = useState<number | null>(null)
  const onPointer = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const viewWidth = event.currentTarget.viewBox.baseVal.width
    setActive(
      nearestIndex(xs, ((event.clientX - box.left) / box.width) * viewWidth),
    )
  }
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const step = event.key === 'ArrowLeft' ? -1 : 1
      setActive((i) => Math.min(count - 1, Math.max(0, (i ?? count) + step)))
    } else if (event.key === 'Escape') {
      setActive(null)
    }
  }
  return { active, setActive, onPointer, onKey }
}

function Frame({
  common,
  width,
  frameRef,
  active,
  xs,
  rows,
  table,
  onKey,
  onLeave,
  children,
}: {
  common: Common
  width: number
  frameRef: RefObject<HTMLDivElement | null>
  active: number | null
  xs: number[]
  rows: (
    index: number,
  ) => { name: string; color?: string; value: number | null }[]
  table: { name: string; values: (number | null)[] }[]
  onKey: (event: KeyboardEvent<HTMLDivElement>) => void
  onLeave: () => void
  children: ReactNode
}) {
  const { formatMoney, t } = useWords()

  const tableId = useId()
  const format = (v: number | null) =>
    v === null ? '—' : formatMoney(v, common.currency)
  const left = active === null ? 0 : (xs[active] / width) * 100
  return (
    <div
      ref={frameRef}
      className={styles.frame}
      tabIndex={0}
      role="group"
      aria-label={common.label}
      aria-describedby={tableId}
      onKeyDown={onKey}
      onBlur={onLeave}
    >
      {children}
      {active !== null && (
        <div
          className={`${styles.tip} ${left > 60 ? styles.tipLeft : ''}`}
          style={{ left: `${left}%` }}
          role="status"
        >
          <b>{common.tipLabels[active]}</b>
          {rows(active).map((row) => (
            <div key={row.name} className={styles.tipRow}>
              <span>
                {row.color && (
                  <i
                    className={styles.swatch}
                    style={{ background: row.color }}
                  />
                )}
                {row.name}
              </span>
              <span className="num">{format(row.value)}</span>
            </div>
          ))}
        </div>
      )}
      {/* The wrapper is hidden, not the table: a table ignores a width of 1px, and a long one made
          the page scroll sideways on phones. */}
      <div className="sr-only">
        <table id={tableId}>
          <caption>{common.label}</caption>
          <thead>
            <tr>
              <th scope="col">{t.charts.monthColumn}</th>
              {table.map((s) => (
                <th key={s.name} scope="col">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {common.tipLabels.map((label, i) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {table.map((s) => (
                  <td key={s.name}>{format(s.values[i])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Axes({
  ticks,
  y,
  width,
  labels,
  x,
  height,
  currency,
}: {
  ticks: number[]
  y: (v: number) => number
  width: number
  labels: string[]
  x: (i: number) => number
  height: number
  currency: Currency
}) {
  const { formatCompact } = useWords()

  // Every other month past eight, and fewer where a long range would run together.
  const every = Math.max(
    labels.length > 8 ? 2 : 1,
    Math.ceil((labels.length * 36) / (width - PAD.left - PAD.right)),
  )
  const last = labels.length - 1
  return (
    <>
      {ticks.map((t) => (
        <g key={t}>
          <line
            className={t === 0 ? styles.base : styles.grid}
            x1={PAD.left}
            x2={width - PAD.right}
            y1={y(t)}
            y2={y(t)}
          />
          <text x={PAD.left - 6} y={y(t) + 3} textAnchor="end">
            {formatCompact(t, currency)}
          </text>
        </g>
      ))}
      {labels.map((label, i) =>
        i % every === last % every ? (
          <text key={i} x={x(i)} y={height - 6} textAnchor="middle">
            {label}
          </text>
        ) : null,
      )}
    </>
  )
}

function points(
  values: (number | null)[],
  x: (i: number) => number,
  y: (v: number) => number,
) {
  // Separate runs, so a gap (null) breaks the line instead of joining across it.
  const runs: string[][] = [[]]
  values.forEach((v, i) => {
    if (v === null) {
      if (runs.at(-1)!.length) runs.push([])
    } else runs.at(-1)!.push(`${x(i)},${y(v)}`)
  })
  return runs.filter((r) => r.length > 0)
}

/** Lines, or an area under a line, with a crosshair and tooltip (AC-7). */
export function LineChart({
  series,
  zero = false,
  ...common
}: Common & {
  series: Series[]
  /** Always include zero on the axis. */
  zero?: boolean
}) {
  const { ref, width } = useWidth()
  const height = common.height ?? 170
  const n = common.labels.length
  const [min, max] = axisRange(
    series.flatMap((s) => s.values.filter((v): v is number => v !== null)),
    zero || series.some((s) => s.area),
  )
  const ticks = niceTicks(min, max, 4)
  const y0 = ticks[0]
  const y1 = ticks.at(-1)!
  const x = (i: number) =>
    PAD.left + (width - PAD.left - PAD.right) * (n === 1 ? 0.5 : i / (n - 1))
  const y = (v: number) =>
    PAD.top + (height - PAD.top - PAD.bottom) * (1 - (v - y0) / (y1 - y0))
  const xs = common.labels.map((_, i) => x(i))
  const { active, setActive, onPointer, onKey } = useActive(n, xs)
  const baseline = y(Math.max(0, y0))

  return (
    <Frame
      common={common}
      width={width}
      frameRef={ref}
      active={active}
      xs={xs}
      onKey={onKey}
      onLeave={() => setActive(null)}
      rows={(i) =>
        series
          .slice()
          .reverse()
          .map((s) => ({ name: s.name, color: s.color, value: s.values[i] }))
      }
      table={series}
    >
      <svg
        className={styles.chart}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={(event) =>
          event.pointerType === 'mouse' && setActive(null)
        }
      >
        <Axes
          ticks={ticks}
          y={y}
          width={width}
          labels={common.labels}
          x={x}
          height={height}
          currency={common.currency}
        />
        {series.map((s) =>
          points(s.values, x, y).map((run, r) => (
            <g key={`${s.name}-${r}`}>
              {s.area && (
                <polygon
                  points={`${run[0].split(',')[0]},${baseline} ${run.join(' ')} ${run.at(-1)!.split(',')[0]},${baseline}`}
                  fill={s.area}
                  fillOpacity={0.22}
                />
              )}
              <polyline
                points={run.join(' ')}
                fill="none"
                stroke={s.color}
                strokeWidth={s.area ? 1.5 : 2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </g>
          )),
        )}
        {series.map((s) => {
          const last = s.values.at(-1)
          return last === null || last === undefined ? null : (
            <g key={s.name}>
              {s.area && (
                <circle
                  cx={x(n - 1) - 5}
                  // Never below the plot, where a value near zero would put it on the month labels.
                  cy={Math.min(y(last) + 5, height - PAD.bottom - SPOT)}
                  r={SPOT}
                  fill="var(--s2)"
                  fillOpacity={0.45}
                />
              )}
              <circle cx={x(n - 1)} cy={y(last)} r={4} fill={s.color} />
            </g>
          )
        })}
        {active !== null && (
          <line
            className={styles.crosshair}
            x1={xs[active]}
            x2={xs[active]}
            y1={PAD.top}
            y2={height - PAD.bottom}
          />
        )}
      </svg>
    </Frame>
  )
}

/** A column's width in its month's band: with a gap, and never into the next one. */
const columnWidth = (band: number) =>
  Math.min(44, band > 12 ? band - 6 : band * 0.7)

/** Monthly columns with an optional dashed reference line (such as the average). */
export function ColumnChart({
  name,
  values,
  reference,
  ...common
}: Common & {
  name: string
  values: number[]
  reference?: { value: number; label: string }
}) {
  const { ref, width } = useWidth()
  const height = common.height ?? 170
  const n = values.length
  const max = Math.max(...values, reference?.value ?? 0, 1)
  const ticks = niceTicks(0, max, 4)
  const y1 = ticks.at(-1)!
  const band = (width - PAD.left - PAD.right) / Math.max(1, n)
  const barWidth = columnWidth(band)
  const x = (i: number) => PAD.left + i * band + band / 2
  const y = (v: number) =>
    PAD.top + (height - PAD.top - PAD.bottom) * (1 - v / y1)
  const xs = values.map((_, i) => x(i))
  const { active, setActive, onPointer, onKey } = useActive(n, xs)

  return (
    <Frame
      common={common}
      width={width}
      frameRef={ref}
      active={active}
      xs={xs}
      onKey={onKey}
      onLeave={() => setActive(null)}
      rows={(i) => [
        { name, color: 'var(--s2)', value: values[i] },
        ...(reference
          ? [{ name: reference.label, value: reference.value }]
          : []),
      ]}
      table={[{ name, values }]}
    >
      <svg
        className={styles.chart}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={(event) =>
          event.pointerType === 'mouse' && setActive(null)
        }
      >
        <Axes
          ticks={ticks}
          y={y}
          width={width}
          labels={common.labels}
          x={x}
          height={height}
          currency={common.currency}
        />
        {values.map((v, i) =>
          v > 0 ? (
            <rect
              key={i}
              x={x(i) - barWidth / 2}
              y={y(v)}
              width={barWidth}
              height={y(0) - y(v)}
              rx={Math.min(4, (y(0) - y(v)) / 2)}
              fill={i === n - 1 || i === active ? 'var(--s2)' : 'var(--bar)'}
            />
          ) : null,
        )}
        {reference && (
          <line
            x1={PAD.left}
            x2={width - PAD.right}
            y1={y(reference.value)}
            y2={y(reference.value)}
            stroke="var(--ink-2)"
            strokeDasharray="4 3"
          />
        )}
        {active !== null && (
          <line
            className={styles.crosshair}
            x1={xs[active]}
            x2={xs[active]}
            y1={PAD.top}
            y2={height - PAD.bottom}
          />
        )}
      </svg>
    </Frame>
  )
}

/**
 * Monthly columns made of parts, such as net worth by account group: positive values stand on
 * zero in order, negative ones (debts) hang under it. The tooltip starts with the `total`.
 */
export function StackedColumns({
  parts,
  total,
  ...common
}: Common & {
  parts: { name: string; color: string; values: number[] }[]
  total: { name: string; values: number[] }
}) {
  const { ref, width } = useWidth()
  const height = common.height ?? 200
  const n = common.labels.length
  const columns = common.labels.map((_, i) => {
    let above = 0
    let below = 0
    const segments = parts.map(({ color, values }) => {
      const value = values[i]
      const from = value < 0 ? below : above
      if (value < 0) below += value
      else above += value
      return { color, from, to: from + value }
    })
    return { above, below, segments }
  })
  // The axis ends at the largest debt itself: a whole step for a small one would stand empty.
  const y0 = Math.min(0, ...columns.map((c) => c.below))
  const ticks = niceTicks(
    y0,
    Math.max(0, ...columns.map((c) => c.above)),
    4,
  ).filter((tick) => tick >= y0)
  const y1 = ticks.at(-1)!
  const band = (width - PAD.left - PAD.right) / Math.max(1, n)
  const barWidth = columnWidth(band)
  const x = (i: number) => PAD.left + i * band + band / 2
  const y = (v: number) =>
    PAD.top + (height - PAD.top - PAD.bottom) * (1 - (v - y0) / (y1 - y0))
  const xs = columns.map((_, i) => x(i))
  const { active, setActive, onPointer, onKey } = useActive(n, xs)

  return (
    <Frame
      common={common}
      width={width}
      frameRef={ref}
      active={active}
      xs={xs}
      onKey={onKey}
      onLeave={() => setActive(null)}
      rows={(i) => [
        { name: total.name, value: total.values[i] },
        ...parts.map((p) => ({
          name: p.name,
          color: p.color,
          value: p.values[i],
        })),
      ]}
      table={[total, ...parts]}
    >
      <svg
        className={styles.chart}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={(event) =>
          event.pointerType === 'mouse' && setActive(null)
        }
      >
        <Axes
          ticks={ticks}
          y={y}
          width={width}
          labels={common.labels}
          x={x}
          height={height}
          currency={common.currency}
        />
        {columns.map(({ segments }, i) => (
          <g key={i} opacity={i === n - 1 || i === active ? 1 : 0.5}>
            {segments.map(({ color, from, to }, s) =>
              from === to ? null : (
                <rect
                  key={s}
                  x={x(i) - barWidth / 2}
                  y={y(Math.max(from, to))}
                  width={barWidth}
                  height={y(Math.min(from, to)) - y(Math.max(from, to))}
                  fill={color}
                />
              ),
            )}
          </g>
        ))}
        {active !== null && (
          <line
            className={styles.crosshair}
            x1={xs[active]}
            x2={xs[active]}
            y1={PAD.top}
            y2={height - PAD.bottom}
          />
        )}
      </svg>
    </Frame>
  )
}

type PairedRow = {
  id: string
  label: string
  /** Stands before the bars, with the label above them. */
  icon?: ReactNode
  a: number
  b: number | null
}

/**
 * Horizontal paired bars: this month against the average, with the values written out (R-12). A row
 * with `parts` opens them on a tap, drawn on the same scale.
 */
export function PairedBars({
  rows,
  currency,
  names,
}: {
  rows: (PairedRow & { parts?: PairedRow[] })[]
  currency: Currency
  names: [string, string]
}) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.a, r.b ?? 0]))
  const folds = rows.some((r) => r.parts?.length)
  const bar = (row: PairedRow) => (
    <PairedBar row={row} max={max} currency={currency} names={names} />
  )
  return (
    <div className={styles.bars}>
      {rows.map((row) => (
        <FoldRow key={row.id} aligned={folds} row={bar(row)}>
          {row.parts && row.parts.length > 0 && (
            <div className={styles.partBars}>
              {row.parts.map((part) => (
                <Fragment key={part.id}>{bar(part)}</Fragment>
              ))}
            </div>
          )}
        </FoldRow>
      ))}
    </div>
  )
}

function PairedBar({
  row,
  max,
  currency,
  names,
}: {
  row: PairedRow
  max: number
  currency: Currency
  names: [string, string]
}) {
  const { formatMoney } = useWords()

  const track = (value: number, color: string) => (
    <i style={{ width: `${(value / max) * 100}%`, background: color }} />
  )
  return (
    <span className={row.icon ? styles.iconBar : styles.bar}>
      {row.icon}
      <span className={styles.barLabel}>{row.label}</span>
      <span className={styles.tracks} aria-hidden="true">
        {track(row.a, 'var(--s1)')}
        {row.b !== null && track(row.b, 'var(--s2)')}
      </span>
      <span className={styles.barValue}>
        <span className="sr-only">{names[0]}: </span>
        {formatMoney(row.a, currency, { decimals: 'never' })}
        {row.b !== null && (
          <span className={styles.barSub}>
            <span className="sr-only">{names[1]}: </span>
            {formatMoney(row.b, currency, { decimals: 'never' })}
          </span>
        )}
      </span>
    </span>
  )
}

export function Legend({
  items,
}: {
  items: { name: string; color?: string; dash?: boolean }[]
}) {
  return (
    <div className={styles.legend}>
      {items.map((item) => (
        <span key={item.name}>
          <i
            className={item.dash ? styles.dash : undefined}
            style={item.dash ? undefined : { background: item.color }}
          />
          {item.name}
        </span>
      ))}
    </div>
  )
}
