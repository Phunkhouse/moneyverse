'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { withoutLanguage } from '@/server/language.ts'
import { ScreenBar } from '../../_shell/ScreenBar.tsx'
import { WaitingEntries } from '../../_quickadd/WaitingEntries.tsx'
import { useWords } from '#words'
import styles from './settings.module.scss'

/**
 * From 760 px the list with the chosen setting beside it. On a phone one of the two: the list at
 * /settings, or a setting with the way back.
 */
export function SettingsFrame({
  list,
  children,
}: {
  list: ReactNode
  children: ReactNode
}) {
  const { t } = useWords()
  const inside = withoutLanguage(usePathname()) !== '/settings'

  return (
    <main className={inside ? styles.inside : undefined}>
      <div className={styles.listOnly}>
        <ScreenBar title={<h1>{t.settings.title}</h1>} settings />
      </div>
      <div className={styles.columns}>
        <div className={`${styles.waiting} ${styles.listOnly}`}>
          <WaitingEntries />
        </div>
        <div className={`${styles.list} ${styles.listOnly}`}>{list}</div>
        <div className={styles.detail}>{children}</div>
      </div>
    </main>
  )
}
