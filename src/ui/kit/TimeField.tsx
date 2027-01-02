'use client'

import {
  TimeField as SubfloorTimeField,
  type TimeFieldProps,
} from '@subfloor/react'
import { useWords } from '#words'
import styles from './TimeField.module.scss'

type Props = Omit<
  TimeFieldProps,
  'label' | 'hint' | 'error' | 'fieldClassName' | 'labels'
> & {
  label: string
  hint?: string
  error?: string
}

/**
 * A time of day on Subfloor's TimeField (ADR 0007): typed, or chosen from its lists, in the page's
 * words. Its value is text such as `12:00`. `className` places the whole field.
 */
export function TimeField({ className, ...rest }: Props) {
  const { t } = useWords()

  return (
    <SubfloorTimeField
      {...rest}
      labels={t.timeField}
      fieldClassName={[styles.field, className].filter(Boolean).join(' ')}
      className={styles.control}
    />
  )
}
