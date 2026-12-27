import type { ReactNode } from 'react'
import styles from './settings.module.scss'

export type SettingIconName =
  'moon' | 'speech' | 'cash' | 'calendar' | 'label' | 'file' | 'devices'

const ICONS: Record<SettingIconName, ReactNode> = {
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  speech: <path d="M4 5h16v11H11l-4 4v-4H4zM8 9.5h8M8 12.5h5" />,
  cash: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  label: <path d="M4 4h8l8 8-8 8-8-8zM8.5 8.5h.1" />,
  file: <path d="M6 3h8l4 4v14H6zM14 3v4h4" />,
  devices: (
    <>
      <path d="M12 17H3V5h16v3" />
      <rect x="15" y="11" width="6" height="10" rx="1.5" />
    </>
  ),
}

/** A setting's icon over its spot, as categories have; these cannot be chosen for one. */
export const SettingIcon = ({ name }: { name: SettingIconName }) => (
  <span className={styles.spot} aria-hidden="true">
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable={false}
    >
      {ICONS[name]}
    </svg>
  </span>
)
