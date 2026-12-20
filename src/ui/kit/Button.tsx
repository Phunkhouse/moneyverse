'use client'

import { Button as SubfloorButton } from '@subfloor/react'
import type { ComponentPropsWithRef, ReactNode } from 'react'
import styles from './Button.module.scss'

type Props = Omit<ComponentPropsWithRef<'button'>, 'aria-busy'> & {
  /** `primary` (one per screen or panel), `ghost` (Subfloor's secondary) or `danger`. */
  variant?: 'primary' | 'ghost' | 'danger'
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
} as const

/** An action, on Subfloor's Button (ADR 0007). Buttons have no sizes; a link is ButtonLink. */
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
      className={[styles.button, block && styles.block, className]
        .filter(Boolean)
        .join(' ')}
    />
  )
}
