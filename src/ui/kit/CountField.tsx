'use client'

import {
  NumberField as SubfloorNumberField,
  type NumberFieldProps,
} from '@subfloor/react'
import { useWords } from '#words'
import { withoutPattern } from './numberInput.ts'
import styles from './TextField.module.scss'

type Props = Omit<
  NumberFieldProps,
  | 'hint'
  | 'error'
  | 'fieldClassName'
  | 'className'
  | 'locale'
  | 'decimals'
  | 'invalidMessage'
  | 'rangeMessage'
  | 'ref'
> & {
  min: number
  max: number
  hint?: string
  error?: string
}

/** A whole number, such as how many months, on Subfloor's NumberField in the kit's field look. */
export function CountField({ min, max, ...rest }: Props) {
  const { t, language } = useWords()
  const range = t.forms.countRange(min, max)
  return (
    <SubfloorNumberField
      {...rest}
      ref={withoutPattern}
      locale={language}
      decimals={0}
      min={min}
      max={max}
      invalidMessage={range}
      rangeMessage={range}
      fieldClassName={styles.field}
      className={styles.control}
    />
  )
}
