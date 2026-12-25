import { RadioGroup } from '@subfloor/react'
import styles from './TextTiles.module.scss'

type Props<V extends string> = {
  /** The group's name, shown above the tiles. */
  label: string
  options: readonly { value: V; label: string }[]
  /** The chosen value; '' when none of the tiles is it. */
  value: V | ''
  onValueChange: (value: V) => void
  /** Shared by groups that are one choice together: one stop for Tab, arrows through all. */
  name?: string
}

/**
 * One of many very short names, such as the days of a month: Subfloor's RadioGroup with
 * `look="tiles"`. A last name longer than the others makes its tile wider.
 */
export function TextTiles<V extends string>(props: Props<V>) {
  return <RadioGroup<V> {...props} look="tiles" className={styles.tiles} />
}
