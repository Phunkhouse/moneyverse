import type { ReactNode } from 'react'
import { useWords } from '#words'
import { ScreenBar } from '../../_shell/ScreenBar.tsx'
import { WaitingEntries } from '../../_quickadd/WaitingEntries.tsx'
import styles from './settings.module.scss'

type Props = {
  title: string
  intro?: ReactNode
  /** A button beside the title. */
  actions?: ReactNode
  /** At /settings, where a phone shows the list alone. */
  besideList?: boolean
  children: ReactNode
}

/** One setting: a panel beside the list, or on a phone a screen of its own with the way back. */
export function SettingScreen({
  title,
  intro,
  actions,
  besideList = false,
  children,
}: Props) {
  const { t } = useWords()

  return (
    <div className={`${styles.panel} ${besideList ? styles.besideList : ''}`}>
      <ScreenBar
        className={styles.panelBar}
        back={{ href: '/settings', label: t.settings.backTo }}
        title={
          <>
            {/* The screen's title on a phone; beside the list, a part of Settings. */}
            <h1 className={styles.phoneTitle}>{title}</h1>
            <h2 className={styles.panelTitle}>{title}</h2>
          </>
        }
        actions={actions}
        settings
      />
      <div className={styles.panelBody}>
        {!besideList && (
          <div className={styles.phoneWaiting}>
            <WaitingEntries />
          </div>
        )}
        {intro && <p className={styles.intro}>{intro}</p>}
        {children}
      </div>
    </div>
  )
}
