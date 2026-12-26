'use client'

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useTransition,
} from 'react'
import type { WorthData } from '@/app/_lib/money.ts'
import type { WorthGraph as Graph } from '@/server/money/worth-graph.ts'
import { WorthGraph } from '@/ui/charts/WorthGraph.tsx'
import type { IsoDate } from '@/ui/format.ts'
import { Card, DateField, Figure, Note, Segmented } from '@/ui/kit/index.ts'
import { ChartsIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { worthBetweenAction } from './actions.ts'
import styles from './insights.module.scss'

const PERIODS = ['1', '3', '6', '12', 'all', 'custom'] as const
type Period = (typeof PERIODS)[number]

/** Grafy's first card: net worth as one line or by account, with its own periods (MON-119). */
export function NetWorth({ data }: { data: WorthData }) {
  const { t, formatMoney, formatDate, formatDayMonth } = useWords()
  const words = t.charts.worth
  const [show, setShow] = useState<'total' | 'accounts'>('total')
  const [period, setPeriod] = useState<Period>('3')
  const [picked, setPicked] = useState<string | null>(null)
  const [active, setActive] = useState<number | null>(null)
  const custom = useCustom(data, period === 'custom')

  const graph =
    period === 'custom'
      ? (custom.graph ?? data.graphs[3]!)
      : // A period can lose its history when an old account is hidden or deleted.
        (data.graphs[period] ?? data.graphs[3]!)
  const days = graph.days as IsoDate[]
  const { total } = graph
  // Another period has other days; the one looked at may be past its end for a moment.
  const at = active !== null && active < days.length ? active : null
  const index = at ?? days.length - 1

  const choose = (next: Period) => {
    if (next === 'custom') custom.start(graph)
    setPeriod(next)
    setActive(null)
  }

  const layers = graph.accounts
    .filter(({ values }) => values.some((v) => v))
    // What is owed at the end goes last, as under the graph.
    .toSorted((a, b) => owed(a.values) - owed(b.values))
    .map(({ id, values }) => ({ id, values, ...data.accounts[id] }))
  const whole = (minor: number, signed = false) =>
    formatMoney(minor, data.currency, { decimals: 'never', signed })

  /** Without this year's number, so that a phone needs two lines at most. */
  const date = (day: IsoDate) =>
    day.slice(0, 4) === data.today.slice(0, 4)
      ? formatDayMonth(day)
      : formatDate(day)
  const change = total[index] - total[0]
  const added = graph.added
    .filter(({ day }) => day <= days[index])
    .reduce((sum, { minor }) => sum + minor, 0)
  const full =
    at === null && period !== 'custom' && period !== 'all' && data.whole[period]
  const since = full
    ? words.in(words.periods[period].long)
    : words.since(date(days[0]))

  return (
    <Card
      className={styles.plain}
      icon={<ChartsIcon />}
      title={t.charts.netWorth}
      action={
        <Segmented
          compact
          label={words.show}
          value={show}
          onChange={(next) => {
            setShow(next)
            setPicked(null)
          }}
          options={[
            { value: 'total', label: t.charts.netWorth },
            { value: 'accounts', label: words.accounts },
          ]}
        />
      }
    >
      <p className={styles.netFigure}>
        <Figure text={whole(total[index])} />
      </p>
      <p className={styles.netChange}>
        {at !== null && words.on(date(days[at]))}
        <span
          className={styles.change}
          data-trend={change > 0 ? 'good' : change < 0 ? 'bad' : undefined}
        >
          {whole(change, true)}
        </span>{' '}
        {since}
        {added !== 0 && words.added(whole(added, true))}
      </p>
      <div className={styles.chart} aria-busy={custom.pending}>
        {days.length > 1 ? (
          <WorthGraph
            label={show === 'total' ? t.charts.netWorth : words.byAccount}
            days={days}
            total={total}
            layers={show === 'total' ? undefined : layers}
            picked={picked}
            currency={data.currency}
            active={at}
            onActive={setActive}
          />
        ) : (
          <Note>{words.tooShort}</Note>
        )}
      </div>
      <div className={styles.periods}>
        <Segmented<Period>
          label={words.period}
          wrap
          value={period}
          onChange={choose}
          options={PERIODS.map((value) => ({
            value,
            label: (
              <>
                <span className={styles.short} aria-hidden="true">
                  {words.periods[value].short}
                </span>
                <span className={styles.long}>{words.periods[value].long}</span>
              </>
            ),
            disabled: value !== 'custom' && data.graphs[value] === null,
          }))}
        />
      </div>
      {period === 'custom' && (
        <div className={styles.dates}>
          <DateField
            label={words.from}
            value={custom.from}
            min={data.first}
            max={data.today}
            onValueChange={(from) => custom.change(from, custom.to)}
          />
          <DateField
            label={words.to}
            value={custom.to}
            min={data.first}
            max={data.today}
            onValueChange={(to) => custom.change(custom.from, to)}
          />
        </div>
      )}
      {custom.failed && period === 'custom' && (
        <Note role="alert">{words.failed}</Note>
      )}
      {show === 'accounts' && (
        <ul className={styles.layers} aria-label={words.list}>
          {[
            ...layers.filter((l) => !owed(l.values)).toReversed(),
            ...layers.filter((l) => owed(l.values)),
          ].map(({ id, name, color, values }) => (
            <li key={id}>
              <button
                type="button"
                aria-pressed={picked === id}
                data-quiet={(picked !== null && picked !== id) || undefined}
                onClick={() => setPicked(picked === id ? null : id)}
              >
                <i style={{ background: `var(--${color})` }} />
                <span>{name}</span>
                <span className="num">
                  {values[index] === null ? words.notYet : whole(values[index])}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Note className={styles.note}>
        {words.note(data.currency)}
        {graph.estimated && ` ${t.charts.estimatedNote}`}
      </Note>
    </Card>
  )
}

/** 1 for an account below zero at the end of the period. */
const owed = (values: (number | null)[]) => ((values.at(-1) ?? 0) < 0 ? 1 : 0)

/**
 * The chosen days and their graph. It opens on the graph shown before, and is loaded again when
 * the page's data changes, such as after a new entry.
 */
function useCustom(data: WorthData, open: boolean) {
  const [days, setDays] = useState({ from: data.first, to: data.today })
  const [graph, setGraph] = useState<Graph | null>(null)
  const [failed, setFailed] = useState(false)
  const [pending, startTransition] = useTransition()
  /** Only the last choice counts, whichever answer comes last. */
  const latest = useRef(0)

  const load = (from: string, to: string) => {
    const mine = ++latest.current
    startTransition(async () => {
      const loaded = await worthBetweenAction(from, to).catch(() => null)
      if (mine !== latest.current) return
      setFailed(loaded === null)
      if (loaded) setGraph(loaded)
    })
  }
  const reload = useEffectEvent(() => {
    if (open && days.from && days.to) load(days.from, days.to)
  })
  useEffect(() => reload(), [data])

  return {
    ...days,
    graph,
    failed,
    pending,
    start(shown: Graph) {
      latest.current++
      setDays({ from: shown.days[0], to: shown.days.at(-1)! })
      setGraph(shown)
      setFailed(false)
    },
    change(from: string, to: string) {
      setDays({ from, to })
      // An emptied field keeps the graph until there is a day again.
      if (from && to) load(from, to)
    },
  }
}
