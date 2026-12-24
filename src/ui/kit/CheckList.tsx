'use client'

import { Checkbox, CheckboxGroup } from '@subfloor/react'
import type { ReactNode } from 'react'
import styles from './CheckList.module.scss'
import { SpotIcon, type SpotIconName } from './SpotIcon.tsx'
import type { Tint } from './Card.tsx'

export type CheckItem = {
  id: string
  label: string
  hint?: string
  icon: SpotIconName
  tint: Tint
  checked: boolean
  /** Shown as it is, such as one that comes with another. */
  disabled?: boolean
  /** Under the item before it. */
  nested?: boolean
}

type Props = {
  label: string
  items: CheckItem[]
  onCheckedChange: (id: string, checked: boolean) => void
  /** Between the label and the items, such as a search. */
  children?: ReactNode
}

/** Any number of things from a list, each with its icon: Subfloor's CheckboxGroup (ADR 0007). */
export function CheckList({ label, items, onCheckedChange, children }: Props) {
  return (
    <CheckboxGroup label={label} className={styles.group}>
      {children}
      {items.length > 0 && (
        <div className={styles.list}>
          {items.map((item) => (
            <Checkbox
              key={item.id}
              // Out of the form around them: the caller sends what is chosen.
              form=""
              fieldClassName={item.nested ? styles.nested : styles.item}
              label={
                <span className={styles.label}>
                  <SpotIcon name={item.icon} tint={item.tint} />
                  <span>{item.label}</span>
                </span>
              }
              hint={item.hint}
              checked={item.checked}
              disabled={item.disabled}
              onChange={(event) =>
                onCheckedChange(item.id, event.currentTarget.checked)
              }
            />
          ))}
        </div>
      )}
    </CheckboxGroup>
  )
}
