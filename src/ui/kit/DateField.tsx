'use client'

import {
  DateField as SubfloorDateField,
  type DateFieldProps,
} from '@subfloor/react'
import { useWords } from '#words'
import styles from './DateField.module.scss'

type Props = Omit<
  DateFieldProps,
  'label' | 'hint' | 'error' | 'fieldClassName' | 'labels'
> & {
  label: string
  hint?: string
  error?: string
}

/**
 * A day on Subfloor's DateField (ADR 0007): typed, or chosen from its calendar, in the page's words. Its
 * value is text such as `2026-12-20`, never a Date; the form sends it so. `className` places
 * the whole field.
 */
export function DateField({ className, ...rest }: Props) {
  const { t } = useWords()

  return (
    <SubfloorDateField
      {...rest}
      labels={t.dateField}
      fieldClassName={[styles.field, className].filter(Boolean).join(' ')}
      className={styles.control}
    />
  )
}
