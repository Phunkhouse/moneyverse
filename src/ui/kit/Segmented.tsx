'use client'

import { Segmented as SubfloorSegmented } from '@subfloor/react'
import styles from './Segmented.module.scss'

type Option<T extends string> = { value: T; label: string }

type Props<T extends string> = {
  /** The group's accessible name. */
  label: string
  options: readonly Option<T>[]
  value: T
  onChange: (value: T) => void
  disabled?: boolean
}

/**
 * A short row of choices on Subfloor's Segmented (ADR 0007): native radio buttons, so arrow keys
 * move the choice, and a row that scrolls rather than overflow a narrow screen.
 */
export function Segmented<T extends string>({ onChange, ...rest }: Props<T>) {
  return (
    <SubfloorSegmented<T>
      {...rest}
      className={styles.group}
      onValueChange={onChange}
    />
  )
}
