import type { CSSProperties } from 'react'
import type { BudgetPart, BudgetsData, ShownBudget } from '@/app/_lib/money.ts'

import { FigureParts, FoldRow, Money, SpotIcon } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './budgets.module.scss'

const ARC = 'M46 140 A104 104 0 0 1 254 140'
/** Space between two parts, in hundredths of the arc. */
const GAP = 0.9

/**
 * Spending as an arc of the whole budget: the four largest categories, the rest, and a mark where
 * the month is (board 01). For a total within its budget; the list below it says the same.
 */
export function SpendingGauge({
  total,
  data,
}: {
  total: ShownBudget
  data: BudgetsData
}) {
  const { formatMoney, t } = useWords()

  const top = data.budgeted
    .filter((c) => c.spentCzk > 0)
    .sort((a, b) => b.spentCzk - a.spentCzk)
    .slice(0, 4)
  const rest = total.spentCzk - top.reduce((sum, c) => sum + c.spentCzk, 0)
  const parts = [
    ...top.map((c) => ({
      id: c.id,
      minor: c.spentCzk,
      color: `var(--${c.color})`,
    })),
    { id: 'rest', minor: rest, color: 'var(--ink-3)' },
  ]
    .filter((part) => part.minor > 0)
    .map((part, i, all) => ({
      ...part,
      length: (part.minor / total.budgetCzk) * 100,
      start:
        (all.slice(0, i).reduce((sum, p) => sum + p.minor, 0) /
          total.budgetCzk) *
        100,
    }))
  const angle = Math.PI * (1 - data.monthPercent / 100)
  const at = (radius: number) => ({
    x: 150 + radius * Math.cos(angle),
    y: 140 - radius * Math.sin(angle),
  })
  const spent = formatMoney(total.shown.spent, data.currency, {
    decimals: 'never',
  })
  const left = data.days - data.day
  const folds = top.some((c) => c.parts.length > 0)
  const line = (
    { icon, color }: Pick<BudgetPart, 'icon' | 'color'>,
    name: string,
    spent: number,
    inArc: boolean,
  ) => (
    <span className={styles.topRow}>
      <SpotIcon name={icon} tint={color} />
      <span>{name}</span>
      <strong>
        <Money minor={spent} currency={data.currency} />
      </strong>
      {/* The colour of its part of the arc. */}
      {inArc && (
        <i
          style={{ '--tint': `var(--${color})` } as CSSProperties}
          aria-hidden="true"
        />
      )}
    </span>
  )
  return (
    <>
      <svg className={styles.gauge} viewBox="0 0 300 152" aria-hidden="true">
        <path d={ARC} className={styles.track} />
        {parts.map((part) => (
          <path
            key={part.id}
            d={ARC}
            pathLength={100}
            style={{ stroke: part.color }}
            strokeDasharray={`${Math.max(0.4, part.length - GAP)} 200`}
            strokeDashoffset={-part.start}
          />
        ))}
        <line
          x1={at(88).x}
          y1={at(88).y}
          x2={at(120).x}
          y2={at(120).y}
          className={styles.mark}
        />
        <text
          x="150"
          y="118"
          className={spent.length > 11 ? styles.long : styles.figure}
        >
          <FigureParts text={spent} as="tspan" />
        </text>
        <text x="150" y="138">
          {t.budgets.of(
            formatMoney(total.shown.budget, data.currency, {
              decimals: 'never',
            }),
          )}
        </text>
      </svg>
      <p className="sr-only">
        {spent}{' '}
        {t.budgets.spentOf(formatMoney(total.shown.budget, data.currency))}
      </p>
      <ul className={styles.top4}>
        {top.map((c) => (
          <li key={c.id}>
            <FoldRow aligned={folds} row={line(c, c.name, c.shown.spent, true)}>
              {c.parts.length > 0 && (
                <ul>
                  {c.parts.map((part) => (
                    <li key={part.id}>
                      {line(
                        part,
                        part.id === c.id ? t.charts.direct : part.name,
                        part.spent,
                        false,
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </FoldRow>
          </li>
        ))}
      </ul>
      <p className={styles.foot}>
        <strong className={styles.pos}>
          {t.budgets.remaining(formatMoney(total.shown.left, data.currency))}
        </strong>
        <span>{t.budgets.daysToGo(left)}</span>
      </p>
    </>
  )
}
