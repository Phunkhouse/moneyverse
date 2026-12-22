'use client'

import { useRef, useState } from 'react'
import type { WebsiteIcon } from '@/app/api/website-icon/route.ts'
import { Button, Note, PictureTile, TextField } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import styles from './accounts.module.scss'
import type { PictureChoice } from './PicturePicker.tsx'

type Props = {
  value: PictureChoice | null
  onChange: (value: PictureChoice) => void
  /** The server refused the picture. */
  error?: string
}

/** A website's icon as an account's picture (R-29, ADR 0013): loaded once, saved with the form. */
export function WebsitePicture({ value, onChange, error }: Props) {
  const [address, setAddress] = useState(value?.website ?? '')
  const [problem, setProblem] = useState<string>()
  const [busy, setBusy] = useState(false)
  // The last one asked for wins, should an earlier answer come later.
  const asked = useRef(0)
  const load = async () => {
    if (busy) return
    if (!address.trim()) {
      setProblem(cs.accounts.fields.websiteMissing)
      return
    }
    const mine = ++asked.current
    setProblem(undefined)
    setBusy(true)
    const result = await loadIcon(address)
    if (mine !== asked.current) return
    setBusy(false)
    if (typeof result === 'string') setProblem(result)
    else
      onChange({
        field: result.image,
        src: result.image,
        website: result.website,
      })
  }
  return (
    <div className={styles.picture}>
      <TextField
        label={cs.accounts.fields.website}
        value={address}
        onValueChange={setAddress}
        // Enter loads the icon; it would send the whole form.
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          void load()
        }}
        placeholder="banka.cz"
        inputMode="url"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="off"
        maxLength={2_048}
        error={problem ?? error}
      />
      <div className={styles.website}>
        {value && <PictureTile src={value.src} />}
        <p aria-live="polite">
          {value?.website && cs.accounts.fields.iconOf(value.website)}
        </p>
        <Button type="button" variant="ghost" busy={busy} onClick={load}>
          {cs.accounts.fields.loadIcon}
        </Button>
      </div>
      <Note>{cs.accounts.fields.websiteNote}</Note>
    </div>
  )
}

/** The icon, or what to tell the user. */
async function loadIcon(address: string): Promise<WebsiteIcon | string> {
  try {
    const response = await fetch('/api/website-icon', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ address }),
    })
    if (response.ok) return (await response.json()) as WebsiteIcon
    if (response.status === 429) return cs.accounts.fields.websiteTooMany
  } catch {
    // No connection: the same words, which offer another way.
  }
  return cs.accounts.fields.websiteFailed
}
