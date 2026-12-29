'use client'

import type { IsoDate } from '@/ui/format.ts'
import { useWords } from '#words'
import styles from './DateLeaf.module.scss'

/**
 * A day as a leaf of a calendar, its month over its number, at the start of a Row (MON-103).
 * Decorative: the row says the whole date to a screen reader.
 */
export function DateLeaf({
  day,
  attention = false,
}: {
  day: IsoDate
  /** The day waits for something to be done. */
  attention?: boolean
}) {
  const { formatMonthShort } = useWords()
  return (
    <span
      className={[styles.leaf, attention && styles.attention]
        .filter(Boolean)
        .join(' ')}
      aria-hidden="true"
    >
      <span className={styles.month}>{formatMonthShort(day.slice(0, 7))}</span>
      <span className={styles.day}>{Number(day.slice(8))}</span>
    </span>
  )
}

/** The leaf's empty room, in a row whose day the row above already shows. */
export function DateLeafGap() {
  return <span className={styles.gap} aria-hidden="true" />
}
