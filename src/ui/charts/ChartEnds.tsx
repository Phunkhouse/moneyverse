import type { CSSProperties } from 'react'
import styles from './ChartEnds.module.scss'

/** The dates under a chart's two ends, with "Today" between them under its day. */
export function ChartEnds({
  first,
  last,
  today,
}: {
  first: string
  last: string
  /** Where today is, as a share of the width; left out when it is not in the chart. */
  today?: { at: number; label: string }
}) {
  return (
    <p
      className={styles.ends}
      style={{ '--at': today?.at ?? 0.5 } as CSSProperties}
    >
      <span>{first}</span>
      {today && <b>{today.label}</b>}
      <span>{last}</span>
    </p>
  )
}
