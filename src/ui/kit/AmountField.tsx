'use client'

import { parseNumber } from '@subfloor/core'
import {
  NumberField as SubfloorNumberField,
  type NumberFieldProps,
} from '@subfloor/react'
import type { FormEvent, ReactNode } from 'react'
import { thousandsIn } from '@/server/money/parse.ts'
import { useWords } from '#words'
import styles from './TextField.module.scss'

/**
 * The largest amount the field takes either way. Well inside what a JavaScript number holds
 * exactly with two decimals, so the text sent to the server is the amount typed.
 */
export const AMOUNT_LIMIT = 999_999_999_999

type Props = Omit<
  NumberFieldProps,
  | 'label'
  | 'hint'
  | 'error'
  | 'fieldClassName'
  | 'locale'
  | 'decimals'
  | 'invalidMessage'
  | 'rangeMessage'
  | 'step'
  | 'buttons'
> & {
  label: ReactNode
  hint?: string
  error?: string
  /** The label and hint at the left, the amount at the right, for a list of amounts. */
  inline?: boolean
}

/**
 * An amount of money on Subfloor's NumberField (ADR 0007): the language's form (1 234,50 or
 * 1234.50), at most two decimals, the kit's field look. `onValueChange` gets a number, null when empty, or NaN while the
 * text cannot be read: Subfloor reports only numbers, so without NaN a sheet would keep the last
 * one and could save an amount other than the one shown. A form sends the text as shown. Either
 * way the server parses and checks it into minor units (`parseAmount`), never this.
 */
export function AmountField({
  className,
  inline,
  min = -AMOUNT_LIMIT,
  max = AMOUNT_LIMIT,
  value,
  onValueChange,
  onChange,
  onInputCapture,
  ...rest
}: Props) {
  const { t, language } = useWords()

  return (
    <SubfloorNumberField
      {...rest}
      // Subfloor writes any number it is given into the field, NaN too ("NaN"); undefined leaves
      // the text being typed as it is.
      value={value !== undefined && Number.isNaN(value) ? undefined : value}
      onValueChange={onValueChange}
      // Subfloor reads every comma as the decimal mark, so commas between thousands go first.
      // Not by setting `value`: React would then miss the change.
      onInputCapture={(event) => {
        onInputCapture?.(event)
        const input = event.currentTarget
        for (const { index } of [
          ...input.value.matchAll(thousandsIn(language)),
        ].reverse())
          input.setRangeText('', index, index + 1, 'preserve')
      }}
      // Subfloor reports only numbers it can read; this also reports NaN, on every edit.
      onChange={(event) => {
        onChange?.(event)
        onValueChange?.(parseNumber(event.currentTarget.value))
      }}
      locale={language}
      decimals={2}
      min={min}
      max={max}
      invalidMessage={t.forms.amountInvalid}
      rangeMessage={t.forms.amountRange}
      fieldClassName={[styles.field, inline && styles.inline, className]
        .filter(Boolean)
        .join(' ')}
      className={styles.control}
    />
  )
}

/**
 * For a form's `onSubmit` with amount fields that sends their text: an amount still being typed
 * in is left first, so it is sent rounded as shown; one that cannot be read stops the submit and
 * the browser says why there, so the text is kept (a form action would empty the field).
 */
export function settleAmounts(event: FormEvent<HTMLFormElement>) {
  const form = event.currentTarget
  const active = document.activeElement
  if (active instanceof HTMLInputElement && active.closest('.sf-number'))
    active.blur()
  for (const input of form.querySelectorAll<HTMLInputElement>(
    '.sf-number input',
  )) {
    if (input.checkValidity()) continue
    event.preventDefault()
    input.focus()
    input.reportValidity()
    return
  }
}

/** Text from the server or a form (as shown or plain) as the field's number; null when unreadable. */
export function amountFromText(text: string | null | undefined) {
  const value = parseNumber(text ?? '')
  return value === null || Number.isNaN(value) ? null : value
}
