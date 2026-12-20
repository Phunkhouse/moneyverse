'use client'

import { Select as SubfloorSelect, type SelectProps } from '@subfloor/react'
import styles from './Select.module.scss'

type Option = { value: string; label: string }

type Props = Omit<
  SelectProps,
  'label' | 'options' | 'hint' | 'error' | 'fieldClassName' | 'children'
> & {
  label: string
  options: readonly Option[]
  hint?: string
  error?: string
}

/**
 * A choice from a list, on Subfloor's Select (ADR 0007): a native <select> with the kit's caret,
 * and its own list where the browser can style it. `className` places the whole field; for a
 * controlled select use `onValueChange`, as `onChange` misses a choice made before hydration.
 */
export function Select({ className, ...rest }: Props) {
  return (
    <SubfloorSelect
      {...rest}
      fieldClassName={[styles.field, className].filter(Boolean).join(' ')}
      className={styles.control}
    />
  )
}
