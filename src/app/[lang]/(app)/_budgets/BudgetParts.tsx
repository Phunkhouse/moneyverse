import type { CSSProperties } from 'react'
import type { BudgetsData, MonthBudget, ShownBudget } from '@/app/_lib/money.ts'
import type { BudgetState, BudgetUse } from '@/server/money/budgets.ts'

import { Figure, SpotIcon, Tag, type Tint } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './budgets.module.scss'

/** How much of a budget is spent, with a mark where the month is. The text beside it says both. */
function BudgetBar({
  percent,
  state,
  monthPercent,
  tint,
}: Pick<BudgetUse, 'percent' | 'state'> & {
  monthPercent: number
  /** A budget's own colour; the total is drawn in the ink. */
  tint?: Tint
}) {
  return (
    <span
      className={[
        styles.bar,
        !tint && styles.total,
        state !== 'ok' && styles[state],
      ]
        .filter(Boolean)
        .join(' ')}
      style={tint && ({ '--tint': `var(--${tint})` } as CSSProperties)}
      aria-hidden="true"
    >
      <i style={{ width: `${Math.min(100, percent)}%` }} />
      <b style={{ left: `${monthPercent}%` }} />
    </span>
  )
}

/** All budgets together: a sentence, the bar, and spending beside the month (boards 09 and 03). */
export function BudgetSummary({
  total,
  data: { day, days, monthPercent, currency },
}: {
  total: ShownBudget
  data: BudgetsData
}) {
  const { formatPercent, formatMoney, t } = useWords()
  const percent = (whole: number) => formatPercent(whole / 100, { digits: 0 })

  const { budget, spent, left } = total.shown
  const money = (minor: number) => formatMoney(minor, currency)
  return (
    <div>
      <p className={styles.lead}>
        <strong>
          <Figure text={money(spent)} />
        </strong>{' '}
        {t.budgets.spentOf(money(budget))}{' '}
        {total.state === 'over' ? (
          <>
            {t.budgets.overBy}{' '}
            <strong className={styles.neg}>
              <Figure text={money(Math.abs(left))} />
            </strong>
            .
          </>
        ) : (
          <>
            {t.budgets.left}{' '}
            <strong className={styles.pos}>
              <Figure text={money(left)} />
            </strong>{' '}
            {t.budgets.leftFor(days - day)}
          </>
        )}
      </p>
      <BudgetBar
        percent={total.percent}
        // Being ahead of the month is said by the two percentages, so only over has a colour.
        state={total.state === 'over' ? 'over' : 'ok'}
        monthPercent={monthPercent}
      />
      <p className={styles.scale}>
        <span>{t.budgets.spentPercent(percent(total.percent))}</span>
        <span className={styles.today}>
          {t.budgets.monthPercent(percent(monthPercent))}
        </span>
      </p>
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
    <p className={styles.muted}>
      {data.missingRate ? t.budgets.missingRate : t.charts.estimatedNote}
    </p>
  )
}
