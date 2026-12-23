'use client'

import { RadioGroup } from '@subfloor/react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { SEARCH_MAX_LENGTH, searchFor } from '@/server/money/search.ts'
import {
  ICON_GROUPS,
  type IconGroup,
  type IconName,
} from '@/server/money/types.ts'
import { useWords } from '#words'
import type { Tint } from './Card.tsx'
import styles from './IconPicker.module.scss'
import { Note } from './Note.tsx'
import { SearchField } from './SearchField.tsx'
import { SpotIcon } from './SpotIcon.tsx'

type Props = {
  value: IconName
  onValueChange: (icon: IconName) => void
  /** Every icon in this colour, as an account's; each has its own without it. */
  tint?: Tint
}

const GROUPS = Object.entries(ICON_GROUPS) as [IconGroup, readonly IconName[]][]

/**
 * The icon of a category or an account, searched for or chosen among tiles under the groups' names: a Subfloor
 * RadioGroup each with `look="tiles"` (ADR 0007). They share one `name`, so the browser treats them
 * as one choice: one stop for Tab, and arrow keys go through all of them.
 */
export function IconPicker({ value, onValueChange, tint }: Props) {
  const { t } = useWords()
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  // Out of the form around them, as Subfloor keeps a group without a name: React resets a form after
  // its action, and the tiles would lose the choice. The caller sends it.
  useLayoutEffect(() => {
    for (const input of root.current?.querySelectorAll('input') ?? [])
      input.setAttribute('form', '')
  })
  const [query, setQuery] = useState('')
  const matches = searchFor(query)
  const found = GROUPS.map(
    ([group, icons]) =>
      [
        group,
        icons.filter((icon) =>
          matches([t.icons[icon], t.iconWords[icon], t.iconGroups[group]]),
        ),
      ] as const,
  ).filter(([, icons]) => icons.length > 0)

  return (
    <div
      ref={root}
      role="group"
      aria-labelledby={id}
      className={styles.icons}
      data-searching={query ? '' : undefined}
    >
      <p id={id} className={styles.title}>
        {t.categories.icon}
      </p>
      {/* Enter searches nothing more, and must not save the form around it. */}
      <div
        onKeyDown={(event) => {
          if (event.key === 'Enter' && event.target instanceof HTMLInputElement)
            event.preventDefault()
        }}
      >
        <SearchField
          label={t.iconPicker.search}
          placeholder={t.iconPicker.searchIn}
          value={query}
          onValueChange={setQuery}
          maxLength={SEARCH_MAX_LENGTH}
        />
      </div>
      <div role="status">
        {found.length === 0 && <Note>{t.iconPicker.none}</Note>}
      </div>
      {found.map(([group, icons]) => (
        <RadioGroup<IconName>
          key={group}
          look="tiles"
          name={`icons-${id}`}
          label={t.iconGroups[group]}
          value={icons.includes(value) ? value : ''}
          onValueChange={onValueChange}
          options={icons.map((icon) => ({
            value: icon,
            label: t.icons[icon],
            media: <SpotIcon name={icon} tint={tint} />,
          }))}
          className={`${styles.picker} ${styles.group}`}
        />
      ))}
    </div>
  )
}
