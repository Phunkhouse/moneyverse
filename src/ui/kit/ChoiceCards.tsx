import { RadioGroup } from '@subfloor/react'
import styles from './ChoiceCards.module.scss'

type Props<V extends string> = {
  /** The group's name, for screen readers: a title above already says what the cards choose. */
  label: string
  options: readonly { value: V; label: string; hint: string }[]
  value: V | ''
  onValueChange: (value: V) => void
  /** Beside each other where there is room, instead of one under the other. */
  sideBySide?: boolean
  disabled?: boolean
  /** Shared by groups that are one choice together, such as with TextTiles. */
  name?: string
}

/** One of a few choices that need a line of explanation: Subfloor's RadioGroup as cards. */
export function ChoiceCards<V extends string>({
  label,
  options,
  value,
  onValueChange,
  sideBySide = false,
  ...rest
}: Props<V>) {
  return (
    <RadioGroup<V>
      {...rest}
      look="cards"
      label={label}
      options={options}
      value={value}
      onValueChange={onValueChange}
      className={`${styles.cards} ${sideBySide ? styles.sideBySide : ''}`}
    />
  )
}
