'use client'

import { parseNumber } from '@subfloor/core'
import {
  NumberField as SubfloorNumberField,
  type NumberFieldProps,
} from '@subfloor/react'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  type FocusEvent,
  type FormEvent,
  type ReactNode,
} from 'react'
import { thousandsIn } from '@/server/money/parse.ts'
import { useWords } from '#words'
import type { Words } from '../words.ts'
import { withoutPattern } from './numberInput.ts'
import styles from './TextField.module.scss'

/**
 * The largest amount the field takes either way. Well inside what a JavaScript number holds
 * exactly with two decimals, so the text sent to the server is the amount typed.
 */
export const AMOUNT_LIMIT = 999_999_999_999

/**
 * Marks the thousands of a number in a field nobody types in. Spaces are written into it. A comma
 * must not be: Subfloor and the browser's check read it as the decimal mark, so "1,234" would be
 * 1.234. The field keeps "1234.5", and its box draws "1,234.5" over it (TextField.module.scss).
 */
function mark(
  input: HTMLInputElement,
  { thousandsMark, markThousands }: Words,
) {
  const value = parseNumber(input.value)
  const plain = input.value.replace(/\s/g, '')
  const marked =
    value === null || Number.isNaN(value) ? input.value : markThousands(plain)
  const box = input.parentElement!
  if (thousandsMark !== ',') {
    if (marked !== input.value) input.value = marked
  } else if (marked !== input.value) box.dataset.shown = marked
  else delete box.dataset.shown
}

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
  | 'ref'
> & {
  label: ReactNode
  hint?: string
  error?: string
  /** The label and hint at the left, the amount at the right, for a list of amounts. */
  inline?: boolean
}

/**
 * An amount of money on Subfloor's NumberField (ADR 0007): the language's form (1 234,50 or
 * 1 234.50), at most two decimals, the kit's field look. `onValueChange` gets a number, null when
 * empty, or NaN while the text cannot be read: Subfloor reports only numbers, so without NaN a
 * sheet would keep the last one and could save an amount other than the one shown. A form sends
 * the text as shown. Either way the server parses and checks it into minor units (`parseAmount`), never this.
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
  onBlur,
  ...rest
}: Props) {
  const words = useWords()
  const { t, language, formatAmount } = words
  const input = useRef<HTMLInputElement>(null)

  useLayoutEffect(() => withoutPattern(input.current), [])

  // Subfloor writes no thousands mark where the language's own is not a space, as in English. It
  // writes when `value` changes and when the field is left, and a form that is reset goes back to
  // `defaultValue`; what is being typed stays as it is.
  useLayoutEffect(() => {
    if (input.current && input.current !== document.activeElement)
      mark(input.current, words)
  })

  // A reset changes the field without a render or a blur, and only after its event.
  useEffect(() => {
    const form = input.current?.form
    if (!form) return
    let timer: ReturnType<typeof setTimeout>
    const onReset = () => {
      timer = setTimeout(() => {
        if (input.current && input.current !== document.activeElement)
          mark(input.current, words)
      })
    }
    form.addEventListener('reset', onReset)
    return () => {
      clearTimeout(timer)
      form.removeEventListener('reset', onReset)
    }
  }, [words])

  return (
    <SubfloorNumberField
      {...rest}
      ref={input}
      // Subfloor writes any number it is given into the field, NaN too ("NaN"); undefined leaves
      // the text being typed as it is.
      value={value !== undefined && Number.isNaN(value) ? undefined : value}
      onValueChange={onValueChange}
      onBlur={(event: FocusEvent<HTMLInputElement>) => {
        mark(event.currentTarget, words)
        onBlur?.(event)
      }}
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
      rangeMessage={t.forms.amountRange
        .replace('{min}', formatAmount(Math.round(min * 100)))
        .replace('{max}', formatAmount(Math.round(max * 100)))}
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
