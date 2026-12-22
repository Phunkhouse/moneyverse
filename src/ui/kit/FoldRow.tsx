import type { ReactNode } from 'react'
import { Disclosure as SubfloorDisclosure } from '@subfloor/react'
import styles from './FoldRow.module.scss'

/**
 * A row that opens what it is made of below it, such as a main category's subcategories (ADR 0015):
 * Subfloor's Disclosure with the row as its summary, so nothing in the row may be pressed.
 * Without `children` it is the plain row, `aligned` with the ones beside it that open.
 */
export function FoldRow({
  row,
  aligned = false,
  children,
}: {
  row: ReactNode
  aligned?: boolean
  children?: ReactNode
}) {
  if (!children)
    return <div className={aligned ? styles.aligned : undefined}>{row}</div>
  return (
    <SubfloorDisclosure
      marker="end"
      className={styles.fold}
      summary={<span className={styles.row}>{row}</span>}
    >
      <div className={styles.parts}>{children}</div>
    </SubfloorDisclosure>
  )
}
