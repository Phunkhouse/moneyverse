import Link from 'next/link'
import type { InsightsData } from '@/app/_lib/money.ts'
import { DayLine } from '@/ui/charts/DayLine.tsx'
import { dayPoints } from '@/ui/charts/smooth.ts'
import { Money } from '@/ui/kit/index.ts'
import { ForwardIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import styles from './everyday.module.scss'

/** Net worth in a strip under the everyday balance; its chart is on Grafy. */
export function NetWorthStrip({
  now,
  currency,
  change,
  weeks,
}: {
  now: InsightsData['netWorth'][number]
  currency: InsightsData['currency']
  /** Since the end of last month, in tenths of a percent, without what accounts opened since then
   * opened with; null when it would mislead. */
  change: number | null
  /** Net worth by week, today last. */
  weeks: number[]
}) {
  const { t, formatPercent } = useWords()

  return (
    <Link href="/accounts" className={styles.strip}>
      <span>
        <span className={styles.stripLabel}>{t.charts.netWorth}</span>
        <span className={styles.worth}>
          <span className={styles.stripFigure}>
            <Money
              figure
              minor={now.total}
              currency={currency}
              decimals="never"
              tone="debt"
              estimated={now.estimated}
            />
          </span>
          {!!change && (
            <>
              <span className={change > 0 ? styles.up : styles.down}>
                {change > 0 ? '▲' : '▼'}{' '}
                {formatPercent(Math.abs(change) / 1000)}
              </span>
              <span className={styles.period}>{t.overview.thisMonth}</span>
            </>
          )}
        </span>
      </span>
      <span className={styles.stripTrend}>
        <DayLine points={dayPoints(weeks, weeks.length)} tint="sage" />
      </span>
      <span className={styles.forward}>
        <ForwardIcon />
      </span>
    </Link>
  )
}
