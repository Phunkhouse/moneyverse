'use client'

import { ThemeMenu as SubfloorThemeMenu } from '@subfloor/react'
import { cs } from '../messages.ts'
import { THEME_STORAGE_KEY } from '../theme.ts'
import styles from './ThemeMenu.module.scss'

const labels = {
  menu: cs.theme.label,
  system: cs.theme.system,
  light: cs.theme.light,
  dark: cs.theme.dark,
}

/**
 * The top bar's theme button: Subfloor's menu of Podle systému, Světlý and Tmavý, in the kit's
 * round icon look. The button shows the current choice's icon before any script runs.
 */
export function ThemeMenu() {
  return (
    <SubfloorThemeMenu
      labels={labels}
      storageKey={THEME_STORAGE_KEY}
      triggerProps={{ className: styles.trigger, title: cs.theme.label }}
    />
  )
}
