import type { ReactNode } from 'react'
import { Mark } from '@/ui/brand/Brand.tsx'
import { BackIcon, GearIcon } from '@/ui/kit/icons.tsx'
import { ButtonLink } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { WaitingEntries } from '../_quickadd/WaitingEntries.tsx'
import styles from './Screen.module.scss'

type Props = {
  title: ReactNode
  /** A link back, before the title, on a screen below another one. */
  back?: {
    href: string
    label: string
  }
  /** From 760 px only: on phones the bar has the title alone. */
  subtitle?: ReactNode
  /** Extra top bar buttons, shown before the gear. */
  actions?: ReactNode
  /** Settings itself: the gear is marked as the current screen. */
  settings?: boolean
  children: ReactNode
}

/**
 * A screen inside the app shell: the top bar with its title, then the content. On phones the bar
 * starts with the logo, or with the way back, and ends with the gear; the header has both.
 */
export function Screen({
  title,
  back,
  subtitle,
  actions,
  settings,
  children,
}: Props) {
  const { t } = useWords()

  return (
    <>
      <header className={styles.top}>
        {back ? (
          <ButtonLink
            href={back.href}
            label={back.label}
            className={styles.back}
          >
            <BackIcon />
          </ButtonLink>
        ) : (
          <span className={styles.mark}>
            <Mark size={44} />
          </span>
        )}
        <div className={styles.titles}>
          <h1>{title}</h1>
          {subtitle && <div className={styles.sub}>{subtitle}</div>}
        </div>
        <div className={styles.actions}>
          {actions}
          <ButtonLink
            href="/settings"
            label={t.nav.settings}
            className={styles.gear}
            aria-current={settings ? 'page' : undefined}
          >
            <GearIcon />
          </ButtonLink>
        </div>
      </header>
      <main className={styles.body}>
        <WaitingEntries />
        {children}
      </main>
    </>
  )
}
