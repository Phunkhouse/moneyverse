import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'
import type { AccountColor } from '@/server/money/types.ts'
import styles from './Card.module.scss'

/** The design's named colours (docs/design/README.md). */
export type Tint = AccountColor

type Props = Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  title?: ReactNode
  /** A line icon before the title, as the sections on Přehled have. */
  icon?: ReactNode
  /** A link or button shown at the right of the title, such as "Vše". */
  action?: ReactNode
  /** The flat panel for the key figure on a screen. */
  hero?: boolean
  /** Tints the card in one of the named colours, such as an account group's. */
  tint?: Tint
}

export function Card({
  title,
  icon,
  action,
  hero = false,
  tint,
  className,
  style,
  children,
  ...rest
}: Props) {
  const classes = [
    styles.card,
    hero && styles.hero,
    tint && styles.tinted,
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <section
      className={classes}
      style={
        tint
          ? ({ '--tint': `var(--${tint})`, ...style } as CSSProperties)
          : style
      }
      {...rest}
    >
      {(title || action) && (
        <header className={styles.head}>
          {title && (
            <h2>
              {icon}
              {title}
            </h2>
          )}
          {action && <span className={styles.action}>{action}</span>}
        </header>
      )}
      {children}
    </section>
  )
}
