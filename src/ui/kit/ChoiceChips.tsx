import { RadioGroup } from '@subfloor/react'
import type { ReactNode } from 'react'
import styles from './ChoiceChips.module.scss'

export type ChipOption<V extends string> = {
  value: V
  label: ReactNode
  /** A short tag before the label, such as a currency. */
  tag?: ReactNode
  /** A spot icon or an account's mark before the label; screen readers skip it. */
  icon?: ReactNode
}

type Props<V extends string> = {
  /** The group's name, shown above the chips as a small label unless `hideLabel`. */
  label: string
  /** Only for screen readers, where a heading above already says what the chips choose. */
  hideLabel?: boolean
  options: readonly ChipOption<V>[]
  /** The chosen value; '' when none of the chips is it. */
  value: V | ''
  onValueChange: (value: V) => void
  /** One row that scrolls sideways when the chips do not fit, instead of wrapping. */
  scroll?: boolean
  className?: string
}

/**
 * One choice among chips: Subfloor's RadioGroup with `look="chips"` (ADR 0007), real radio
 * buttons, a tick on the chosen one. Chips that are plain actions are `ActionChip`.
 */
export function ChoiceChips<V extends string>({
  label,
  hideLabel,
  options,
  value,
  onValueChange,
  scroll,
  className,
}: Props<V>) {
  return (
    <RadioGroup<V>
      look="chips"
      scroll={scroll}
      label={label}
      value={value}
      onValueChange={onValueChange}
      className={[styles.chips, hideLabel && styles.hideLabel, className]
        .filter(Boolean)
        .join(' ')}
      options={options.map((option) => ({
        value: option.value,
        media: option.icon,
        label: option.tag ? (
          <>
            <span className={styles.tag}>{option.tag}</span>
            {option.label}
          </>
        ) : (
          option.label
        ),
      }))}
    />
  )
}
