'use client'

import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { ForecastView, forecastsOverview } from '@/app/_lib/money.ts'
import { daysBetween } from '@/server/money/calendar.ts'
import type { ForecastState } from '@/server/money/forecasts.ts'
import { ForecastChart, type ForecastTone } from '@/ui/charts/ForecastChart.tsx'
import type { Currency, IsoDate } from '@/ui/format.ts'
import {
  Card,
  Figure,
  figureEms,
  Money,
  Row,
  RowList,
  SpotIcon,
} from '@/ui/kit/index.ts'
import {
  CheckCircleIcon,
  ClockIcon,
  CrossCircleIcon,
  EqualCircleIcon,
} from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import styles from './forecasts.module.scss'

export type ForecastsData = Awaited<ReturnType<typeof forecastsOverview>>

const LOOKS: Record<ForecastState, { tone: ForecastTone; icon: ReactNode }> = {
  too_early: { tone: 'early', icon: <ClockIcon /> },
  on_track: { tone: 'good', icon: <CheckCircleIcon /> },
  too_close: { tone: 'close', icon: <EqualCircleIcon /> },
  not_working_out: { tone: 'bad', icon: <CrossCircleIcon /> },
  paid_off: { tone: 'good', icon: <CheckCircleIcon /> },
  not_paid_off: { tone: 'bad', icon: <CrossCircleIcon /> },
}

/** Plán's forecasts (R-36, MON-125): one large, the others in a list that opens them there. */
export function Forecasts({ data }: { data: ForecastsData }) {
  const { t } = useWords()

  const [chosen, setChosen] = useState<string | null>(null)
  const name = useRef<HTMLHeadingElement>(null)
  const { currency, forecasts } = data
  const main = forecasts.find((f) => f.id === chosen) ?? forecasts[0]
  const others = forecasts.filter((f) => f !== main)
  const open = (id: string) => {
    setChosen(id)
    // The row is gone from the list, so the reader goes on at the top, where it went.
    window.scrollTo({ top: 0 })
    name.current?.focus({ preventScroll: true })
  }
  return (
    <div className={styles.page}>
      <Card hero>
        <header className={styles.head}>
          <SpotIcon name={main.icon} tint={main.color} />
          <div>
            <h2 ref={name} tabIndex={-1}>
              {main.name}
            </h2>
            <p className={styles.about}>
              {main.category}, <Period forecast={main} />
            </p>
          </div>
        </header>
        <Verdict forecast={main} currency={currency} />
        <ForecastChart
          // Another forecast starts without a day pointed at.
          key={main.id}
          label={t.forecasts.chart(main.name)}
          from={main.round.from as IsoDate}
          days={main.days}
          spentByDay={main.spentByDay}
          cost={main.cost}
          costName={main.comparedWith}
          likely={main.likely}
          tone={LOOKS[main.state].tone}
          finished={main.finished}
          currency={currency}
        />
        {(main.missingRate || main.estimated) && (
          <p className={styles.note}>
            {main.missingRate
              ? t.forecasts.missingRate
              : t.charts.estimatedNote}
          </p>
        )}
      </Card>
      <div className={styles.pair}>
        <Pace forecast={main} currency={currency} />
        <Purchases forecast={main} currency={currency} />
      </div>
      {others.length > 0 && (
        <Card title={t.forecasts.others}>
          <RowList>
            {others.map((f) => (
              <li key={f.id}>
                <Row
                  lead={<SpotIcon name={f.icon} tint={f.color} />}
                  title={f.name}
                  meta={<State state={f.state} />}
                  onClick={() => open(f.id)}
                />
              </li>
            ))}
          </RowList>
        </Card>
      )}
    </div>
  )
}

function Period({ forecast }: { forecast: ForecastView }) {
  const { formatDate } = useWords()
  const { from, to } = forecast.round
  return (
    <>
      <span>{formatDate(from as IsoDate)} –</span>{' '}
      <span>{formatDate(to as IsoDate)}</span>
    </>
  )
}

/** The state in words, with its icon: never by colour alone. */
function State({ state }: { state: ForecastState }) {
  const { t } = useWords()

  const { tone, icon } = LOOKS[state]
  return (
    <span className={`${styles.state} ${styles[tone]}`}>
      {icon}
      {t.forecasts.states[state]}
    </span>
  )
}

function Verdict({
  forecast,
  currency,
}: {
  forecast: ForecastView
  currency: Currency
}) {
  const { formatMoney, t } = useWords()

  const { state, finished, figure } = forecast
  // Exact once it is known; a forecast is rounded, so cents would say too much.
  const amount = formatMoney(figure, currency, {
    decimals: forecast.likely && state !== 'not_paid_off' ? 'never' : 'auto',
  })
  const word =
    state === 'not_paid_off' && !finished
      ? t.forecasts.words.over
      : t.forecasts.words[state]
  return (
    <div className={styles.verdict}>
      <State state={state} />
      <p
        className={styles.figure}
        style={{ '--ems': figureEms(amount).toFixed(2) } as CSSProperties}
      >
        <Figure text={amount} /> <span>{word}</span>
      </p>
      <Why forecast={forecast} currency={currency} />
    </div>
  )
}

/** One sentence that explains the verdict. */
function Why({
  forecast: f,
  currency,
}: {
  forecast: ForecastView
  currency: Currency
}) {
  const { formatDate, formatMoney, t } = useWords()

  const money = (minor: number) => formatMoney(minor, currency)
  const about = (minor: number) =>
    formatMoney(Math.max(0, minor), currency, { decimals: 'never' })
  const date = (day: string) => formatDate(day as IsoDate)
  const text = () => {
    if (f.finished)
      return t.forecasts.final(money(f.spent), money(f.cost), f.comparedWith)
    if (f.state === 'not_paid_off')
      return t.forecasts.reached(money(f.cost), f.comparedWith, f.days - f.day)
    if (!f.ends)
      return f.day === 0
        ? t.forecasts.startsOn(date(f.round.from))
        : t.forecasts.waits(
            daysBetween(f.round.from, f.forecastFrom),
            date(f.forecastFrom),
          )
    const { worst, best } = f.ends
    const end = date(f.round.to)
    if (f.state === 'too_close')
      return t.forecasts.close(about(best), about(-worst), end)
    return f.state === 'on_track'
      ? t.forecasts.between(about(worst), about(best), end)
      : t.forecasts.between(about(-best), about(-worst), end)
  }
  return <p className={styles.why}>{text()}</p>
}

/** What is spent in a month beside what the cost allows. */
function Pace({
  forecast: f,
  currency,
}: {
  forecast: ForecastView
  currency: Currency
}) {
  const { formatDate, formatMoney, t } = useWords()

  const known = f.state !== 'too_early'
  const most = Math.max(f.breakEven, known ? f.pace : 0, 1)
  const aMonth = (minor: number) =>
    t.forecasts.aMonth(formatMoney(minor, currency, { decimals: 'never' }))
  const over = f.state === 'not_paid_off'
  return (
    <Card title={t.forecasts.pace}>
      <dl className={styles.bars}>
        <div className={styles[LOOKS[f.state].tone]}>
          <dt>{f.finished ? t.forecasts.youSpent : t.forecasts.youSpend}</dt>
          <dd>{known ? aMonth(f.pace) : t.forecasts.unknown}</dd>
          <Bar share={known ? f.pace / most : 0} />
        </div>
        <div>
          <dt>{t.forecasts.breakEven}</dt>
          <dd>{aMonth(f.breakEven)}</dd>
          <Bar share={f.breakEven / most} />
        </div>
      </dl>
      <p className={styles.note}>
        {!f.finished && !over
          ? t.forecasts.room(
              formatMoney(f.cost - f.spent, currency),
              f.purchases.more,
            )
          : [
              over && t.forecasts.cheaper(f.comparedWith),
              f.nextFrom
                ? t.forecasts.next(formatDate(f.nextFrom as IsoDate))
                : t.forecasts.once,
            ]
              .filter(Boolean)
              .join(' ')}
      </p>
    </Card>
  )
}

const Bar = ({ share }: { share: number }) => (
  <dd className={styles.bar} aria-hidden="true">
    <i style={{ width: `${share * 100}%` }} />
  </dd>
)

function Purchases({
  forecast: { purchases, spent },
  currency,
}: {
  forecast: ForecastView
  currency: Currency
}) {
  const { formatDate, t } = useWords()

  if (purchases.count === 0)
    return (
      <Card title={t.forecasts.purchases}>
        <p className={styles.note}>{t.forecasts.noPurchases}</p>
      </Card>
    )
  return (
    <Card
      title={t.forecasts.bought(purchases.count)}
      action={<Money minor={spent} currency={currency} />}
    >
      <RowList>
        {purchases.latest.map((p) => (
          <li key={p.id}>
            <Row
              title={p.what}
              meta={formatDate(p.date as IsoDate)}
              trail={<Money minor={p.amountMinor} currency={p.currency} />}
            />
          </li>
        ))}
      </RowList>
    </Card>
  )
}
