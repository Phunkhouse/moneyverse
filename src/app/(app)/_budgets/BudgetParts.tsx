import type { CSSProperties } from 'react'
import type { BudgetsData } from '@/app/_lib/money.ts'
import type { BudgetState, BudgetUse } from '@/server/money/budgets.ts'
import { formatMoney, formatPercent } from '@/ui/format.ts'
import { categoryTint, SpotIcon, Tag, type Tint } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import styles from './budgets.module.scss'

const czk = (minor: number) => formatMoney(minor, 'CZK')
const percent = (whole: number) => formatPercent(whole / 100, { digits: 0 })

/** How much of a budget is spent, with a mark where the month is. The text beside it says both. */
function BudgetBar({
  percent,
  state,
  monthPercent,
  tint,
}: Pick<BudgetUse, 'percent' | 'state'> & {
  monthPercent: number
  /** A category's own colour; the total is drawn in the ink. */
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
  data: { day, days, monthPercent },
}: {
  total: BudgetUse
  data: BudgetsData
}) {
  return (
    <div>
      <p className={styles.lead}>
        <strong>{czk(total.spentCzk)}</strong>{' '}
        {cs.budgets.spentOf(czk(total.budgetCzk))}{' '}
        {total.state === 'over' ? (
          <>
            {cs.budgets.overBy}{' '}
            <strong className={styles.neg}>{czk(-total.leftCzk)}</strong>.
          </>
        ) : (
          <>
            {cs.budgets.left}{' '}
            <strong className={styles.pos}>{czk(total.leftCzk)}</strong>{' '}
            {cs.budgets.leftFor(days - day)}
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
        <span>{cs.budgets.spentPercent(percent(total.percent))}</span>
        <span className={styles.today}>
          {cs.budgets.monthPercent(percent(monthPercent))}
        </span>
      </p>
    </div>
  )
}

function StateTag({ state, leftCzk }: { state: BudgetState; leftCzk: number }) {
  if (state === 'over')
    return <Tag tone="problem">{cs.budgets.over(czk(-leftCzk))}</Tag>
  if (state === 'fast') return <Tag tone="attention">{cs.budgets.fast}</Tag>
  return null
}

/** One category's budget: its name and state, spent of the budget, and the bar. */
export function BudgetLine({
  budget,
  monthPercent,
}: {
  budget: BudgetsData['budgeted'][number]
  monthPercent: number
}) {
  const whole = (minor: number) =>
    formatMoney(minor, 'CZK', { decimals: 'never' })
  return (
    <>
      <SpotIcon name={budget.icon} />
      <span className={styles.line}>
        <span className={styles.top}>
          <span className={styles.name}>
            <span>{budget.name}</span>
            <StateTag state={budget.state} leftCzk={budget.leftCzk} />
          </span>
          <span className={styles.amounts}>
            {whole(budget.spentCzk)}{' '}
            <small>{cs.budgets.of(whole(budget.budgetCzk))}</small>
          </span>
        </span>
        <BudgetBar
          percent={budget.percent}
          state={budget.state}
          monthPercent={monthPercent}
          tint={categoryTint(budget.icon)}
        />
      </span>
    </>
  )
}

/** Why some amounts are approximate or missing; nothing when all are exact. */
export function BudgetNotes({ data }: { data: BudgetsData }) {
  if (!data.estimated && !data.missingRate) return null
  return (
    <p className={styles.muted}>
      {data.missingRate ? cs.budgets.missingRate : cs.charts.estimatedNote}
    </p>
  )
}
