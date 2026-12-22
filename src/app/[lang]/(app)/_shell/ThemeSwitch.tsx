'use client'

import {
  getThemeChoice,
  setThemeChoice,
  syncTheme,
  type ThemeChoice,
} from '@subfloor/core'
import { useSyncExternalStore } from 'react'
import { Segmented } from '@/ui/kit/Segmented.tsx'
import { useWords } from '#words'
import { THEME_STORAGE_KEY } from '@/ui/theme.ts'

// Follows the choice made here, in the top bar's menu or in another tab (Subfloor's event).
function subscribe(onChange: () => void) {
  const stopSync = syncTheme(THEME_STORAGE_KEY)
  document.addEventListener('sf:theme-change', onChange)
  return () => {
    stopSync()
    document.removeEventListener('sf:theme-change', onChange)
  }
}

/** Podle systému, Světlý, Tmavý: the full theme choice, kept per device. */
export function ThemeSwitch() {
  const { t } = useWords()
  const options = [
    { value: 'system', label: t.theme.system },
    { value: 'light', label: t.theme.light },
    { value: 'dark', label: t.theme.dark },
  ] as const

  const choice = useSyncExternalStore<ThemeChoice>(
    subscribe,
    getThemeChoice,
    () => 'system',
  )
  return (
    <Segmented
      label={t.theme.label}
      options={options}
      value={choice}
      onChange={(value) => setThemeChoice(value, THEME_STORAGE_KEY)}
    />
  )
}
