'use client'

import {
  getThemeChoice,
  setThemeChoice,
  syncTheme,
  type ThemeChoice,
} from '@subfloor/core'
import { useSyncExternalStore } from 'react'
import { PictureChoice } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { THEME_STORAGE_KEY } from '@/ui/theme.ts'
import styles from './appearance.module.scss'

// Follows the choice made here or in another tab (Subfloor's event).
function subscribe(onChange: () => void) {
  const stopSync = syncTheme(THEME_STORAGE_KEY)
  document.addEventListener('sf:theme-change', onChange)
  return () => {
    stopSync()
    document.removeEventListener('sf:theme-change', onChange)
  }
}

const useChoice = () =>
  useSyncExternalStore<ThemeChoice>(subscribe, getThemeChoice, () => 'system')

/** What is chosen now, for the list of settings. */
export function AppearanceName() {
  const { t } = useWords()
  return t.theme[useChoice()]
}

/** System, Light, Dark: the full theme choice, kept per device. */
export function AppearanceSetting() {
  const { t } = useWords()
  return (
    <div className={styles.ground}>
      <PictureChoice<ThemeChoice>
        label={t.theme.label}
        value={useChoice()}
        onValueChange={(value) => setThemeChoice(value, THEME_STORAGE_KEY)}
        options={(['system', 'light', 'dark'] as const).map((value) => ({
          value,
          label: t.theme[value],
          picture: <MiniScreen theme={value} />,
        }))}
      />
    </div>
  )
}

/** Overview in small. Its colours are the themes' own, whichever is on now. */
const MiniScreen = ({ theme }: { theme: ThemeChoice }) => (
  <svg viewBox="0 0 96 64" className={styles.screen} aria-hidden="true">
    <Drawing className={theme === 'dark' ? styles.dark : styles.light} />
    {theme === 'system' && (
      <Drawing className={`${styles.dark} ${styles.half}`} />
    )}
  </svg>
)

const Drawing = ({ className }: { className: string }) => (
  <g className={className}>
    <rect width="96" height="64" />
    <rect x="8" y="8" width="42" height="24" rx="5" />
    <rect x="54" y="8" width="15" height="24" rx="4" />
    <rect x="73" y="8" width="15" height="24" rx="4" />
    <path d="M8 56V48l13-3 13 2 14-5 14 1 13-4 13-1v18z" />
  </g>
)
