import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import type { Tint } from './Card.tsx'
import styles from './Row.module.scss'

type Props = {
  lead?: ReactNode
  title: ReactNode
  meta?: ReactNode
  trail?: ReactNode
  /** A smaller line under `trail`, such as the CZK value of a EUR balance. */
  trailSub?: ReactNode
  /** A ground in one of the named colours; put such rows in a tinted RowList. */
  tint?: Tint
  /** A ground of its own inside a tinted card, such as an account group's. */
  raised?: boolean
  href?: string
  onClick?: () => void
}

/** A list row (account, category, later transaction): icon, two lines of text, a value. */
export function Row({
  lead,
  title,
  meta,
  trail,
  trailSub,
  tint,
  raised = false,
  href,
  onClick,
}: Props) {
  const className = [
    styles.row,
    !lead && styles.noLead,
    tint && styles.tinted,
    raised && styles.raised,
  ]
    .filter(Boolean)
    .join(' ')
  const style = tint
    ? ({ '--tint': `var(--${tint})` } as CSSProperties)
    : undefined
  const content = (
    <>
      {lead}
      <span className={styles.text}>
        <span className={styles.title}>{title}</span>
        {meta && <span className={styles.meta}>{meta}</span>}
      </span>
      {(trail || trailSub) && (
        <span className={styles.trail}>
          {trail}
          {trailSub && <span className={styles.sub}>{trailSub}</span>}
        </span>
      )}
    </>
  )
  if (href) {
    return (
      <Link href={href} className={className} style={style}>
        {content}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button
        type="button"
        className={className}
        style={style}
        onClick={onClick}
      >
        {content}
      </button>
    )
  }
  // A span, so the row can also stand in a FoldRow's summary.
  return (
    <span className={className} style={style}>
      {content}
    </span>
  )
}

/** A list of rows separated by lines, or by gaps when each has its own ground. */
export function RowList({
  tinted = false,
  children,
}: {
  tinted?: boolean
  children: ReactNode
}) {
  return (
    <ul className={tinted ? styles.tintedList : styles.list}>{children}</ul>
  )
}
