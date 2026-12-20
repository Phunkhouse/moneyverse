import { Tag as SubfloorTag } from '@subfloor/react'
import type { ReactNode } from 'react'
import styles from './Tag.module.scss'

type Props = {
  /**
   * Subfloor's words (`neutral`, `attention`, `problem`, `done`) and our own: `accent`, for
   * something to come, and `hero`, white on the hero card's gradient. The words carry the
   * meaning; the tone only tints.
   */
  tone?: 'neutral' | 'accent' | 'attention' | 'problem' | 'done' | 'hero'
  children: ReactNode
}

/** A small label for a state or a qualifier next to a value: Subfloor's Tag (ADR 0007). */
export function Tag({ tone = 'neutral', children }: Props) {
  return (
    <SubfloorTag className={styles.tag} tone={tone}>
      {children}
    </SubfloorTag>
  )
}
