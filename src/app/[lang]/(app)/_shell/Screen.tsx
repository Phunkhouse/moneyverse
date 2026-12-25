import type { ReactNode } from 'react'
import { WaitingEntries } from '../_quickadd/WaitingEntries.tsx'
import { ScreenBar, type ScreenBarProps } from './ScreenBar.tsx'
import styles from './Screen.module.scss'

type Props = Pick<ScreenBarProps, 'title' | 'back' | 'actions'> & {
  /** From 760 px only: on phones the bar has the title alone. */
  subtitle?: ReactNode
  children: ReactNode
}

/** A screen inside the app shell: the top bar with its title, then the content. */
export function Screen({ title, subtitle, children, ...bar }: Props) {
  return (
    <>
      <ScreenBar
        {...bar}
        title={
          <>
            <h1>{title}</h1>
            {subtitle && <div className={styles.sub}>{subtitle}</div>}
          </>
        }
      />
      <main className={styles.body}>
        <WaitingEntries />
        {children}
      </main>
    </>
  )
}
