import Link from 'next/link'
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'
import type { ColorName } from '@/server/money/types.ts'
import styles from './Card.module.scss'
import { ForwardIcon } from './icons.tsx'

/** The design's named colours (docs/design/README.md). */
export type Tint = ColorName

type Props = Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  title?: ReactNode
  /** The page the card leads to: its title becomes the link, with a chevron (MON-129). */
  href?: string
  /** Where `href` leads, for screen readers, when the title does not say it. */
  leadsTo?: string
  /** How many there are, quietly after a linked title. */
  count?: number
  /** Plain words right after the title, outside its link. */
  aside?: ReactNode
  /** A line icon before the title, as the sections on Přehled have. */
  icon?: ReactNode
  /** What can be done here, at the right of the title: a `pill` Button, or plain information. */
  action?: ReactNode
  /** The flat panel for the key figure on a screen. */
  hero?: boolean
  /** Tints the card in one of the named colours, such as an account group's. */
  tint?: Tint
}

export function Card({
  title,
  href,
  leadsTo,
  count,
  aside,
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
              {href ? (
                <Link href={href} className={styles.link}>
                  {icon}
                  <span>
                    {title}
                    {leadsTo && <span className="sr-only">: {leadsTo}</span>}
                  </span>{' '}
                  {count !== undefined && (
                    <span className={styles.count}>{count}</span>
                  )}
                  <ForwardIcon />
                </Link>
              ) : (
                <>
                  {icon}
                  {title}
                </>
              )}
            </h2>
          )}
          {aside}
          {action && <span className={styles.action}>{action}</span>}
        </header>
      )}
      {children}
    </section>
  )
}
