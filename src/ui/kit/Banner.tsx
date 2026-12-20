import { Banner as SubfloorBanner } from '@subfloor/react'
import type { ReactNode } from 'react'
import styles from './Banner.module.scss'

type Props = {
  /** Subfloor's words: `neutral`, `attention` (a warning), `problem` (an error), `done`. */
  tone?: 'neutral' | 'attention' | 'problem' | 'done'
  /** A kit button or link beside the words, such as "Zadat hodnoty". */
  action?: ReactNode
  /**
   * Announced as soon as it appears: on for a problem, which follows an action. Pass `false` for
   * one that is there when the page loads.
   */
  alert?: boolean
  children: ReactNode
}

/** A notice above the content it is about: Subfloor's Banner (ADR 0007). */
export function Banner({
  tone = 'neutral',
  action,
  alert = tone === 'problem',
  children,
}: Props) {
  return (
    <SubfloorBanner
      className={styles.banner}
      tone={tone}
      action={action}
      role={alert ? 'alert' : undefined}
    >
      <p>{children}</p>
    </SubfloorBanner>
  )
}
