'use client'

import { TextField as SubfloorTextField } from '@subfloor/react'
import { cs } from '@/ui/messages.ts'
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
}

/** Filters what is under it as one types: Subfloor's search field, with its clear button. */
export function SearchField({ className, ...rest }: Props) {
  return (
    <div className={[styles.search, className].filter(Boolean).join(' ')}>
      <SearchIcon />
      <SubfloorTextField
        {...rest}
        type="search"
        hideLabel
        clearLabel={cs.common.clearSearch}
        autoComplete="off"
        enterKeyHint="search"
        fieldClassName={styles.field}
        className={styles.control}
      />
    </div>
  )
}
