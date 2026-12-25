import type { ReactNode } from 'react'
import { Mark } from '@/ui/brand/Brand.tsx'
import { BackIcon, GearIcon } from '@/ui/kit/icons.tsx'
import { ButtonLink } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './Screen.module.scss'

export type ScreenBarProps = {
  /** The heading, and what stands under it. */
  title: ReactNode
  /** A link back, before the title, on a screen below another one. */
  back?: {
    href: string
    label: string
  }
  /** Extra buttons, shown before the gear. */
  actions?: ReactNode
  /** Inside Settings: the gear is marked as the current screen. */
  settings?: boolean
  className?: string
}

/**
 * A screen's top bar. On phones it starts with the logo, or with the way back, and ends with the
 * gear; from 760 px the header has both.
 */
export function ScreenBar({
  title,
  back,
  actions,
  settings,
  className = '',
}: ScreenBarProps) {
  const { t } = useWords()

  return (
    <header className={`${styles.top} ${className}`}>
      {back ? (
        <ButtonLink href={back.href} label={back.label} className={styles.back}>
          <BackIcon />
        </ButtonLink>
      ) : (
        <span className={styles.mark}>
          <Mark size={44} />
        </span>
      )}
      <div className={styles.titles}>{title}</div>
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
  )
}
