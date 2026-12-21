import type { ReactNode } from 'react'
import { Mark } from '@/ui/brand/Brand.tsx'
import { ThemeMenu } from '@/ui/kit/ThemeMenu.tsx'
import { AddPill } from './Nav.tsx'
import styles from './Screen.module.scss'

type Props = {
  title: string
  subtitle?: ReactNode
  /** Extra top bar buttons, shown after the theme menu. */
  actions?: ReactNode
  /** Přehled: on phones the logo stands for the title, and "Přidat transakci" ends the bar. */
  home?: boolean
  children: ReactNode
}

/** A screen inside the app shell: the top bar with its title, then the content. */
export function Screen({ title, subtitle, actions, home, children }: Props) {
  return (
    <>
      <header className={styles.top}>
        {home && (
          <span className={styles.mark}>
            <Mark size={56} />
          </span>
        )}
        <div className={home ? styles.homeTitles : styles.titles}>
          <h1>{title}</h1>
          {subtitle && <div className={styles.sub}>{subtitle}</div>}
        </div>
        <div className={styles.actions}>
          <ThemeMenu />
          {actions}
          {home && <AddPill />}
        </div>
      </header>
      <main className={styles.body}>{children}</main>
    </>
  )
}
