import type { CSSProperties } from 'react'
import type { BudgetsData, MonthBudget, ShownBudget } from '@/app/_lib/money.ts'
import type { BudgetState, BudgetUse } from '@/server/money/budgets.ts'

import { firstDayOf, lastDayOf } from '@/server/money/calendar.ts'
import { Downhill } from '@/ui/charts/Downhill.tsx'
import type { IsoDate } from '@/ui/format.ts'
import { SpotIcon, Tag, type Tint } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { periodOf } from '../_month/period.ts'
import styles from './budgets.module.scss'

/** How much of a budget is spent, with a mark where the month is. The text beside it says both. */
function BudgetBar({
  percent,
  state,
  monthPercent,
  tint,
}: Pick<BudgetUse, 'percent' | 'state'> & {
  monthPercent: number
  /** The budget's own colour. */
  tint: Tint
}) {
  return (
    <span
      className={`${styles.bar} ${state === 'ok' ? '' : styles[state]}`}
      style={{ '--tint': `var(--${tint})` } as CSSProperties}
      aria-hidden="true"
    >
      <i style={{ width: `${Math.min(100, percent)}%` }} />
      <b style={{ left: `${monthPercent}%` }} />
    </span>
  )
}

/** How much of the month is left, for the head of the whole budget's card. */
export function DaysToGo({ data }: { data: BudgetsData }) {
  const { t } = useWords()

  return (
    <span className={styles.days}>
      <i aria-hidden="true" />
      {t.budgets.daysToGo(data.days - data.day)}
    </span>
  )
}

/** All budgets together: what is left, drawn day by day, and the same as a sentence for a screen reader. */
export function BudgetSummary({
  total,
  data,
}: {
  total: ShownBudget
  data: BudgetsData
}) {
  const { formatDayAxis, formatMoney, formatPeriod, t } = useWords()

  const { budget, spent, left } = total.shown
  const money = (minor: number) => formatMoney(minor, data.currency)
  const over = total.state === 'over'
  const figure = money(Math.abs(left))
  const period = periodOf(formatPeriod, data.month, data.monthStart)
  return (
    <div>
      <p className="sr-only">
        {period && `${period}: `}
        {money(spent)} {t.budgets.spentOf(money(budget))}{' '}
        {over
          ? `${t.budgets.overBy} ${figure}.`
          : `${t.budgets.left} ${figure} ${t.budgets.leftFor(data.days - data.day)}`}
      </p>
      <Downhill
        leftByDay={data.leftByDay}
        days={data.days}
        tone={over ? 'over' : data.belowPace ? 'below' : 'even'}
        amount={figure}
        word={over ? t.budgets.overWord : t.budgets.leftWord}
        labels={{
          first: formatDayAxis(
            firstDayOf(data.month, data.monthStart) as IsoDate,
          ),
          today: t.budgets.today,
          last: formatDayAxis(
            lastDayOf(data.month, data.monthStart) as IsoDate,
          ),
        }}
      />
    </div>
  )
}

function StateTag({ state, over }: { state: BudgetState; over: string }) {
  const { t } = useWords()

  if (state === 'over') return <Tag tone="problem">{t.budgets.over(over)}</Tag>
  if (state === 'fast') return <Tag tone="attention">{t.budgets.fast}</Tag>
  return null
}

/** One budget: its name and state, spent of the amount, the bar, and in Plán what it covers. */
export function BudgetLine({
  budget,
  currency,
  monthPercent,
  covers,
}: {
  budget: MonthBudget
  currency: BudgetsData['currency']
  monthPercent: number
  covers?: boolean
}) {
  const { formatMoney, t } = useWords()

  // Left out below when it would only repeat the budget's name.
  const covered =
    covers &&
    (budget.covers
      .map((c) =>
        c.without.length > 0
          ? t.budgets.coversWithout(c.name, c.without)
          : c.name,
      )
      .join(', ') ||
      t.budgets.noCovers)
  const whole = (minor: number) =>
    formatMoney(minor, currency, { decimals: 'never' })
  return (
    <>
      <SpotIcon name={budget.icon} tint={budget.color} />
      <span className={styles.line}>
        <span className={styles.top}>
          <span className={styles.name}>
            <span>{budget.name}</span>
            <StateTag
              state={budget.state}
              over={formatMoney(Math.abs(budget.shown.left), currency)}
            />
          </span>
          <span className={styles.amounts}>
            {whole(budget.shown.spent)}{' '}
            <small>{t.budgets.of(whole(budget.shown.budget))}</small>
          </span>
        </span>
        <BudgetBar
          percent={budget.percent}
          state={budget.state}
          monthPercent={monthPercent}
          tint={budget.color}
        />
        {covered && covered !== budget.name && (
          <span className={styles.covers}>{covered}</span>
        )}
      </span>
    </>
  )
}

/** Why some amounts are approximate or missing; nothing when all are exact. */
export function BudgetNotes({ data }: { data: BudgetsData }) {
  const { t } = useWords()

  if (!data.estimated && !data.missingRate) return null
  return (
    <p className={`${styles.muted} ${styles.note}`}>
      {data.missingRate ? t.budgets.missingRate : t.charts.estimatedNote}
    </p>
  )
}
