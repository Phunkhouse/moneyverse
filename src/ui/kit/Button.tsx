'use client'

import { Button as SubfloorButton } from '@subfloor/react'
import type { ComponentPropsWithRef, ReactNode } from 'react'
import styles from './Button.module.scss'

type Props = Omit<ComponentPropsWithRef<'button'>, 'aria-busy'> & {
  /**
   * `primary` (one per screen or panel), `ghost` (Subfloor's secondary), `danger`, or `pill`: small
   * and soft, an icon and words, for a card's head.
   */
  variant?: 'primary' | 'ghost' | 'danger' | 'pill'
  /** The width of its container. */
  block?: boolean
  /** Work in progress: a spinner, presses blocked, focus kept. */
  busy?: boolean
  /** What is happening while busy, such as "Ukládání…". */
  busyLabel?: ReactNode
}

const VARIANT = {
  primary: 'primary',
  ghost: 'secondary',
  danger: 'danger',
  pill: 'secondary',
} as const

/** An action, on Subfloor's Button (ADR 0007). A link is ButtonLink. */
export function Button({
  variant = 'primary',
  block = false,
  className,
  ...rest
}: Props) {
  return (
    <SubfloorButton
      {...rest}
      variant={VARIANT[variant]}
      className={[
        styles.button,
        variant === 'pill' && styles.pill,
        block && styles.block,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    />
  )
}
