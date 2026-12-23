'use client'

import { ThemeMenu as SubfloorThemeMenu } from '@subfloor/react'
import { useWords } from '#words'
import { THEME_STORAGE_KEY } from '../theme.ts'
import styles from './ThemeMenu.module.scss'

/**
 * The top bar's theme button: Subfloor's menu of Podle systému, Světlý and Tmavý, in the kit's
 * round icon look. The button shows the current choice's icon before any script runs.
 */
export function ThemeMenu() {
  const { t } = useWords()

  return (
    <SubfloorThemeMenu
      labels={{
        menu: t.theme.label,
        system: t.theme.system,
        light: t.theme.light,
        dark: t.theme.dark,
      }}
      storageKey={THEME_STORAGE_KEY}
      triggerProps={{ className: styles.trigger, title: t.theme.label }}
    />
  )
}
