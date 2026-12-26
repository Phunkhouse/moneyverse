'use client'

import { Button as SubfloorButton } from '@subfloor/react'
import type { ComponentPropsWithRef } from 'react'
import styles from './IconButton.module.scss'

type Props = Omit<ComponentPropsWithRef<'button'>, 'aria-label'> & {
  /** The accessible name; icon buttons have no visible text. */
  label: string
  /** The browser's own tooltip: the label, or "" where the button has another one. */
  title?: string
  /** Small and soft, as a card's `pill` Button. */
  soft?: boolean
}

/** A round button with only an icon, on Subfloor's icon-only Button (ADR 0007). */
export function IconButton({
  label,
  title = label,
  soft = false,
  className,
  ...rest
}: Props) {
  return (
    <SubfloorButton
      {...rest}
      iconOnly
      aria-label={label}
      title={title}
      className={[styles.iconButton, soft && styles.soft, className]
        .filter(Boolean)
        .join(' ')}
    />
  )
}
