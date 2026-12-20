import { Disclosure as SubfloorDisclosure } from '@subfloor/react'
import type { ComponentProps } from 'react'
import styles from './Disclosure.module.scss'

/**
 * A section most people skip, folded behind a row that opens it: archived accounts and
 * categories. Subfloor's Disclosure on native `<details>`; give `count` for how many are inside
 * (ADR 0007). The row lines up with the content below it; its colour is set in `globals.scss`.
 */
export function Disclosure({
  className,
  ...props
}: ComponentProps<typeof SubfloorDisclosure>) {
  return (
    <SubfloorDisclosure
      {...props}
      className={
        className ? `${styles.disclosure} ${className}` : styles.disclosure
      }
    />
  )
}
