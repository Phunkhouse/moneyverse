'use client'

import { Button } from '@/ui/kit/index.ts'
import { PlusIcon } from '@/ui/kit/icons.tsx'
import styles from './HeaderAddButton.module.scss'

/** Adds to a screen's list from its top bar: quiet, and only the plus on a phone. */
export function HeaderAddButton({
  label,
  onClick,
}: {
  label: string
  /** Left out while what it opens is loading. */
  onClick?: () => void
}) {
  return (
    <Button
      variant="ghost"
      className={styles.add}
      onClick={onClick}
      disabled={!onClick}
    >
      <PlusIcon />
      <span>{label}</span>
    </Button>
  )
}
