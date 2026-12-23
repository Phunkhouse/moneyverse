'use client'

import { useState } from 'react'
import type { WebsiteIcon } from '@/app/api/website-icon/route.ts'
import type { ColorName } from '@/server/money/types.ts'
import { Button, Note, PictureBadge, TextField } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import type { Messages } from '@/ui/messages/index.ts'
import styles from './accounts.module.scss'
import type { PictureChoice } from './PicturePicker.tsx'

type Props = {
  value: PictureChoice | null
  onChange: (value: PictureChoice) => void
  /** The account's colour, for the spot behind the picture. */
  color: ColorName
  /** The server refused the picture. */
  error?: string
}

/** A website's icon as an account's picture (R-29, ADR 0013): loaded once, saved with the form. */
export function WebsitePicture({ value, onChange, color, error }: Props) {
  const { t } = useWords()

  const [address, setAddress] = useState(value?.website ?? '')
  const [problem, setProblem] = useState<string>()
  const [busy, setBusy] = useState(false)
  const load = async () => {
    if (busy) return
    if (!address.trim()) {
      setProblem(t.accounts.fields.websiteMissing)
      return
    }
    setProblem(undefined)
    setBusy(true)
    const result = await loadIcon(t, address)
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
        label={t.accounts.fields.website}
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
        {value && <PictureBadge src={value.src} tint={color} />}
        <p aria-live="polite">
          {value?.website && t.accounts.fields.iconOf(value.website)}
        </p>
        <Button type="button" variant="ghost" busy={busy} onClick={load}>
          {t.accounts.fields.loadIcon}
        </Button>
      </div>
      <Note>{t.accounts.fields.websiteNote}</Note>
    </div>
  )
}

/** The icon, or what to tell the user. */
async function loadIcon(
  t: Messages,
  address: string,
): Promise<WebsiteIcon | string> {
  try {
    const response = await fetch('/api/website-icon', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ address }),
    })
    if (response.ok) return (await response.json()) as WebsiteIcon
    if (response.status === 429) return t.accounts.fields.websiteTooMany
  } catch {
    // No connection: the same words, which offer another way.
  }
  return t.accounts.fields.websiteFailed
}
