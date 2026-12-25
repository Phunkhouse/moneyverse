'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { CSSProperties, ReactNode } from 'react'
import { withoutLanguage } from '@/server/language.ts'
import type { Tint } from '@/ui/kit/index.ts'
import { ForwardIcon } from '@/ui/kit/icons.tsx'
import { SettingIcon, type SettingIconName } from './SettingIcon.tsx'
import styles from './settings.module.scss'

/** What /settings shows beside the list from 760 px. */
const FIRST = '/settings/appearance'

type Props = {
  href: string
  icon: SettingIconName
  tint: Tint
  title: string
  /** What it is set to. */
  value?: ReactNode
}

export function SettingsLink({ href, icon, tint, title, value }: Props) {
  const path = withoutLanguage(usePathname())
  return (
    <li>
      <Link
        href={href}
        className={styles.link}
        style={{ '--tint': `var(--${tint})` } as CSSProperties}
        aria-current={path === href ? 'page' : undefined}
        // Filled only where the setting is in view: not on a phone, where the list is alone.
        data-first={path === '/settings' && href === FIRST ? '' : undefined}
      >
        <SettingIcon name={icon} />
        <span className={styles.name}>{title}</span>
        {value && <span className={styles.value}>{value}</span>}
        <ForwardIcon />
      </Link>
    </li>
  )
}
