'use client'

import { Segmented as SubfloorSegmented } from '@subfloor/react'
import type { ReactNode } from 'react'
import styles from './Segmented.module.scss'

type Option<T extends string> = {
  value: T
  label: ReactNode
  disabled?: boolean
}

type Props<T extends string> = {
  /** The group's accessible name. */
  label: string
  options: readonly Option<T>[]
  value: T
  onChange: (value: T) => void
  disabled?: boolean
  /** Equal columns that wrap, for more than five choices. */
  wrap?: boolean
  /** 32px high, for a card's head. */
  compact?: boolean
}

/**
 * A short row of choices on Subfloor's Segmented (ADR 0007): native radio buttons, so arrow keys
 * move the choice, and a row that scrolls rather than overflow a narrow screen.
 */
export function Segmented<T extends string>({
  onChange,
  compact = false,
  ...rest
}: Props<T>) {
  return (
    <SubfloorSegmented<T>
      {...rest}
      className={`${styles.group} ${compact ? styles.compact : ''}`}
      onValueChange={onChange}
    />
  )
}
