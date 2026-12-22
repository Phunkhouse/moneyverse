'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { cs } from '@/ui/messages.ts'
import styles from './FileField.module.scss'

type Props = {
  label: string
  name: string
  accept?: string
}

/**
 * Picks one file. Subfloor has no file field, and the browser's own speaks the browser's language:
 * here it lies unseen over Czech words, so a tap, a dropped file and the keyboard work as usual.
 */
export function FileField({ label, name, accept }: Props) {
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
          onChange={(event) => setFile(event.target.files?.[0]?.name ?? null)}
        />
        <span className={styles.shown} aria-hidden="true">
          <span className={styles.choose}>{cs.common.chooseFile}</span>
          <span className={styles.name}>{file ?? cs.common.noFileChosen}</span>
        </span>
      </div>
    </div>
  )
}
