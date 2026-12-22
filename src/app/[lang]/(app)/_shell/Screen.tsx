import type { ReactNode } from 'react'
import { Mark } from '@/ui/brand/Brand.tsx'
import { BackIcon, GearIcon } from '@/ui/kit/icons.tsx'
import { ButtonLink } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { WaitingEntries } from '../_quickadd/WaitingEntries.tsx'
import { AddPill } from './Nav.tsx'
import styles from './Screen.module.scss'

type Props = {
  title: ReactNode
  /** A link back, before the title, on a screen below another one. */
  back?: {
    href: string
    label: string
    /** Only on phones, where the header has no tabs to go back by. */
    phoneOnly?: boolean
  }
  subtitle?: ReactNode
  /** Extra top bar buttons, shown before the gear. */
  actions?: ReactNode
  /** Přehled: on phones the logo stands for the title, and "Přidat transakci" ends the bar. */
  home?: boolean
  /** The gear that opens Nastavení; left out on Nastavení itself. */
  gear?: boolean
  children: ReactNode
}

/** A screen inside the app shell: the top bar with its title, then the content. */
export function Screen({
  title,
  back,
  subtitle,
  actions,
  home,
  gear = true,
  children,
}: Props) {
  const { t } = useWords()

  return (
    <>
      <header className={styles.top}>
        {home && (
          <span className={styles.mark}>
            <Mark size={56} />
          </span>
        )}
        {back && (
          <ButtonLink
            href={back.href}
            label={back.label}
            className={`${styles.back} ${back.phoneOnly ? styles.phoneOnly : ''}`}
          >
            <BackIcon />
          </ButtonLink>
        )}
        <div className={home ? styles.homeTitles : styles.titles}>
          <h1>{title}</h1>
          {subtitle && <div className={styles.sub}>{subtitle}</div>}
        </div>
        <div className={styles.actions}>
          {actions}
          {gear && (
            <ButtonLink href="/nastaveni" label={t.settings.title}>
              <GearIcon />
            </ButtonLink>
          )}
          {home && <AddPill />}
        </div>
      </header>
      <main className={styles.body}>
        <WaitingEntries />
        {children}
      </main>
    </>
  )
}
