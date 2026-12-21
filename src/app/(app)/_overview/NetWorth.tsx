'use client'

import { useState } from 'react'
import type { InsightsData } from '@/app/_lib/money.ts'
import { LineChart } from '@/ui/charts/Chart.tsx'
import {
  formatMoney,
  formatMonthLong,
  formatMonthNumeric,
  formatMonthShort,
} from '@/ui/format.ts'
import { Segmented, Tag } from '@/ui/kit/index.ts'
import { ChartsIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import styles from './overview.module.scss'

type Range = '6' | '12' | 'all'

/** Přehled's key figure: net worth now, the change against last month, and its chart (R-10). */
export function NetWorth({
  history,
  accountCount,
}: {
  /** Never empty: insightsData covers at least the current month. */
  history: InsightsData['history']
  accountCount: number
}) {
  // The choice is offered on wide screens only (the boards); a phone keeps 12 months.
  const [range, setRange] = useState<Range>('12')
  const now = history.at(-1)!
  const before = history.at(-2)
  const delta = before ? now.total - before.total : null
  const percent =
    before && before.total !== 0
      ? new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 1 }).format(
          (Math.abs(delta!) / Math.abs(before.total)) * 100,
        )
      : null
  const shown = range === 'all' ? history : history.slice(-Number(range))
  const months = shown.map((m) => m.month)
  return (
    <section className={styles.worth}>
      <div className={styles.worthHead}>
        <div>
          <h2 className={styles.eyebrow}>
            <ChartsIcon />
            {cs.charts.netWorth}
          </h2>
          <div className={styles.worthFigure}>
            {formatMoney(now.total, 'CZK', { decimals: 'never' })}
          </div>
          {delta === null ? (
            <p className={styles.delta}>
              {cs.overview.accountsSoFar(accountCount)}
            </p>
          ) : (
            <div className={styles.delta}>
              <Tag tone={delta >= 0 ? 'done' : 'problem'}>
                {delta >= 0 ? '▲' : '▼'}{' '}
                {formatMoney(Math.abs(delta), 'CZK', { decimals: 'never' })}
                {percent && ` · ${percent} %`}
              </Tag>
              <span>{cs.charts.vsLastMonth}</span>
            </div>
          )}
        </div>
        {history.length > 6 && (
          <div className={styles.range}>
            <Segmented<Range>
              label={cs.charts.range}
              value={range}
              onChange={setRange}
              options={[
                { value: '6', label: cs.charts.months(6) },
                { value: '12', label: cs.charts.months(12) },
                ...(history.length > 12
                  ? [{ value: 'all' as const, label: cs.charts.all }]
                  : []),
              ]}
            />
          </div>
        )}
      </div>
      <div className={styles.worthChart}>
        {history.length === 1 ? (
          <ChartPlaceholder />
        ) : (
          <LineChart
            label={cs.charts.netWorth}
            // Past a year, a month's name alone would repeat.
            labels={months.map(
              months.length > 12 ? formatMonthNumeric : formatMonthShort,
            )}
            tipLabels={months.map(formatMonthLong)}
            currency="CZK"
            height={190}
            series={[
              {
                name: cs.charts.netWorth,
                color: 'var(--ink)',
                values: shown.map((m) => m.total),
                area: 'var(--s3)',
              },
            ]}
          />
        )}
      </div>
    </section>
  )
}

/** The first month has one value, which makes no line yet: dots stand where the others will be. */
function ChartPlaceholder() {
  return (
    <>
      <svg
        className={styles.placeholder}
        viewBox="0 0 306 60"
        aria-hidden="true"
      >
        <path d="M0 42H306" />
        {Array.from({ length: 11 }, (_, i) => (
          <circle key={i} cx={14 + i * 25.3} cy={36} r={3} />
        ))}
        <circle className={styles.placeholderSpot} cx={287} cy={31} r={16} />
        <circle className={styles.placeholderNow} cx={292} cy={36} r={4} />
      </svg>
      <p className={styles.placeholderText}>{cs.overview.chartSoon}</p>
    </>
  )
}
