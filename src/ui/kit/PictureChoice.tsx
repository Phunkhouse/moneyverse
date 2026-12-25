import { RadioGroup } from '@subfloor/react'
import type { CSSProperties, ReactNode } from 'react'
import styles from './PictureChoice.module.scss'

type Props<V extends string> = {
  /** The group's name, for screen readers: a title above already says what is chosen. */
  label: string
  /** A picture each, which screen readers skip, over the name. */
  options: readonly { value: V; label: string; picture: ReactNode }[]
  value: V
  onValueChange: (value: V) => void
}

/** One of two to four choices best told by a picture: Subfloor's RadioGroup cards, in one row. */
export function PictureChoice<V extends string>({
  label,
  options,
  value,
  onValueChange,
}: Props<V>) {
  return (
    <RadioGroup<V>
      look="cards"
      label={label}
      value={value}
      onValueChange={onValueChange}
      className={styles.choice}
      style={{ '--columns': options.length } as CSSProperties}
      options={options.map(({ value, label, picture }) => ({
        value,
        label,
        media: <span className={styles.picture}>{picture}</span>,
      }))}
    />
  )
}
