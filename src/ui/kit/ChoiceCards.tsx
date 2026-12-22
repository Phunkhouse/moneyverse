import { RadioGroup } from '@subfloor/react'
import styles from './ChoiceCards.module.scss'

type Props<V extends string> = {
  /** The group's name, for screen readers: a title above already says what the cards choose. */
  label: string
  options: readonly { value: V; label: string; hint: string }[]
  value: V
  onValueChange: (value: V) => void
}

/** One of a few choices that need a line of explanation: Subfloor's RadioGroup as cards. */
export function ChoiceCards<V extends string>({
  label,
  options,
  value,
  onValueChange,
}: Props<V>) {
  return (
    <RadioGroup<V>
      look="cards"
      label={label}
      options={options}
      value={value}
      onValueChange={onValueChange}
      className={styles.cards}
    />
  )
}
