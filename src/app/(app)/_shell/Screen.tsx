import type { ReactNode } from 'react'
import { ThemeMenu } from '@/ui/kit/ThemeMenu.tsx'
import styles from './Screen.module.scss'

type Props = {
  title: string
  subtitle?: ReactNode
  /** Extra top bar buttons, shown before the theme menu. */
  actions?: ReactNode
  children: ReactNode
}

/** A screen inside the app shell: the top bar with its title, then the content. */
export function Screen({ title, subtitle, actions, children }: Props) {
  return (
    <>
      <header className={styles.top}>
        <div className={styles.titles}>
          <h1>{title}</h1>
          {subtitle && <div className={styles.sub}>{subtitle}</div>}
        </div>
        <div className={styles.actions}>
          {actions}
          <ThemeMenu />
        </div>
      </header>
      <main className={styles.body}>{children}</main>
    </>
  )
}
