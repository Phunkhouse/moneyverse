'use client'

import { TextField as SubfloorTextField } from '@subfloor/react'
import { useWords } from '#words'
import { SearchIcon } from './icons.tsx'
import styles from './SearchField.module.scss'

type Props = {
  /** Its name for screen readers; the placeholder says what it looks in. */
  label: string
  placeholder: string
  value: string
  onValueChange: (value: string) => void
  maxLength?: number
  className?: string
  /** Takes the focus when it appears, also in a sheet that opens with it. */
  autoFocus?: boolean
}

/** Filters what is under it as one types: Subfloor's search field, with its clear button. */
export function SearchField({ className, autoFocus, ...rest }: Props) {
  const { t } = useWords()

  return (
    <div className={[styles.search, className].filter(Boolean).join(' ')}>
      <SearchIcon />
      <SubfloorTextField
        {...rest}
        autoFocus={autoFocus}
        data-autofocus={autoFocus ? '' : undefined}
        type="search"
        hideLabel
        clearLabel={t.common.clearSearch}
        autoComplete="off"
        enterKeyHint="search"
        fieldClassName={styles.field}
        className={styles.control}
      />
    </div>
  )
}
