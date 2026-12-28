'use client'

import { RadioGroup } from '@subfloor/react'
import { useState } from 'react'
import type { ColorName } from '@/server/money/types.ts'
import { FileField, PictureBadge, pictureUrl } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './accounts.module.scss'

/** What the form sends (read by `readPicture` in actions.ts), and what to show meanwhile. */
export type PictureChoice = {
  field: string
  src: string
  /** The website it came from. */
  website?: string
}

/** A picture another of the user's accounts has. */
export type OtherPicture = { accountId: string; name: string; hash: string }

type Props = {
  value: PictureChoice | null
  onChange: (value: PictureChoice) => void
  others: OtherPicture[]
  /** The account's colour, for the spot behind the picture. */
  color: ColorName
  /** The server refused the picture. */
  error?: string
}

/** Pixels each way of what is sent: plenty for the 128 px the server keeps. */
const SENT_SIZE = 256

/** An account's own picture (R-29): a file from the device, or one another account has. */
export function PicturePicker({
  value,
  onChange,
  others,
  color,
  error,
}: Props) {
  const { t } = useWords()

  const [unreadable, setUnreadable] = useState(false)
  const pick = async (file: File | null) => {
    setUnreadable(false)
    if (!file) return
    try {
      const src = await shrink(file)
      onChange({ field: src, src })
    } catch {
      setUnreadable(true)
    }
  }
  return (
    <div className={styles.picture}>
      <FileField
        label={t.accounts.fields.picture}
        accept="image/*"
        choose={t.accounts.fields.choosePicture}
        lead={value && <PictureBadge src={value.src} tint={color} />}
        error={unreadable ? t.accounts.fields.pictureInvalid : error}
        onPick={pick}
      />
      {others.length > 0 && (
        <RadioGroup
          look="tiles"
          label={t.accounts.fields.otherPictures}
          value={
            others.find((o) => pictureUrl(o.accountId, o.hash) === value?.src)
              ?.accountId ?? ''
          }
          onValueChange={(accountId) => {
            const { hash } = others.find((o) => o.accountId === accountId)!
            setUnreadable(false)
            onChange({
              field: `copy:${accountId}`,
              src: pictureUrl(accountId, hash),
            })
          }}
          options={others.map(({ accountId, name, hash }) => ({
            value: accountId,
            label: t.accounts.fields.pictureOf(name),
            media: (
              <PictureBadge src={pictureUrl(accountId, hash)} tint={color} />
            ),
          }))}
          className={styles.others}
        />
      )}
    </div>
  )
}

/**
 * Draws the picture small on white before it is sent, so a large photo works and what is hidden in
 * it, such as where it was taken, never leaves the device. The server checks everything again.
 */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const { naturalWidth: width, naturalHeight: height } = image
    if (!width || !height) throw new Error('A picture without a size')
    const scale = SENT_SIZE / Math.max(width, height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SENT_SIZE
    const context = canvas.getContext('2d')!
    context.fillStyle = '#fff'
    context.fillRect(0, 0, SENT_SIZE, SENT_SIZE)
    context.imageSmoothingQuality = 'high'
    const [w, h] = [width * scale, height * scale]
    context.drawImage(image, (SENT_SIZE - w) / 2, (SENT_SIZE - h) / 2, w, h)
    return canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}
