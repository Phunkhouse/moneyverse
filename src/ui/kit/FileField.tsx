'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useWords } from '#words'
import styles from './FileField.module.scss'

type Props = {
  label: string
  /** Left out when the form sends something made from the file instead. */
  name?: string
  accept?: string
  /** The button's words, instead of "Vybrat soubor". */
  choose?: string
  /** Shown before the button, such as the picture chosen. */
  lead?: ReactNode
  error?: string
  onPick?: (file: File | null) => void
}

/**
 * Picks one file. Subfloor has no file field, and the browser's own speaks the browser's language:
 * here it lies unseen over the app's own words, so a tap, a dropped file and the keyboard work as usual.
 */
export function FileField({
  label,
  name,
  accept,
  choose,
  lead,
  error,
  onPick,
}: Props) {
  const { t } = useWords()

  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<string | null>(null)

  // React resets a form after its action, which empties the input without a change event.
  useEffect(() => {
    const form = input.current?.form
    const clear = () => setFile(null)
    form?.addEventListener('reset', clear)
    return () => form?.removeEventListener('reset', clear)
  }, [])

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.control}>
        <input
          ref={input}
          id={id}
          name={name}
          type="file"
          accept={accept}
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => {
            const picked = event.target.files?.[0] ?? null
            setFile(picked?.name ?? null)
            onPick?.(picked)
          }}
        />
        <span className={styles.shown} aria-hidden="true">
          {lead}
          <span className={styles.choose}>{choose ?? t.common.chooseFile}</span>
          <span className={styles.name}>{file ?? t.common.noFileChosen}</span>
        </span>
      </div>
      {error && (
        <p id={`${id}-error`} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
