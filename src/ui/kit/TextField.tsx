'use client'

import {
  TextField as SubfloorTextField,
  type TextFieldProps,
} from '@subfloor/react'
import styles from './TextField.module.scss'

type Props = Omit<
  TextFieldProps,
  'label' | 'hint' | 'error' | 'fieldClassName' | 'clearLabel'
> & {
  label: string
  hint?: string
  error?: string
}

/**
 * A text field on Subfloor's TextField (ADR 0007), with its label, hint and error. `className`
 * places the whole field. A date is a DateField; for a controlled field, `onValueChange` also
 * gets text typed before hydration, which `onChange` misses.
 */
export function TextField({ className, ...rest }: Props) {
  return (
    <SubfloorTextField
      {...rest}
      fieldClassName={[styles.field, className].filter(Boolean).join(' ')}
      className={styles.control}
    />
  )
}
