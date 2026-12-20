import { EmptyState as SubfloorEmptyState } from '@subfloor/react'
import type { ReactNode } from 'react'
import styles from './EmptyState.module.scss'

type Props = {
  icon?: ReactNode
  title: string
  children?: ReactNode
  action?: ReactNode
}

/**
 * What a screen says when it has nothing yet: Subfloor's EmptyState, centred, without a box, as it
 * sits in a card (ADR 0007). A single muted line is a `Note` instead.
 */
export function EmptyState({ icon, title, children, action }: Props) {
  return (
    <SubfloorEmptyState
      className={styles.empty}
      align="center"
      title={title}
      titleAs="h2"
      art={icon && <span className={styles.icon}>{icon}</span>}
      action={action}
    >
      {children && <p>{children}</p>}
    </SubfloorEmptyState>
  )
}
