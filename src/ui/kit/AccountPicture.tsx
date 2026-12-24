'use client'

import { useCallback, useState } from 'react'
import type { AccountLook } from '@/server/money/types.ts'
import { PictureBadge } from './PictureBadge.tsx'
import { SpotIcon } from './SpotIcon.tsx'

/** An account's own picture, or its drawn icon when the picture cannot be loaded, as offline. */
export function AccountPicture({
  src,
  icon,
  color,
}: AccountLook & { src: string }) {
  const [failed, setFailed] = useState(false)
  // A picture in the server's HTML can fail before React listens for it.
  const check = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth === 0) setFailed(true)
  }, [])
  return failed ? (
    <SpotIcon name={icon} tint={color} />
  ) : (
    <PictureBadge
      src={src}
      tint={color}
      ref={check}
      onError={() => setFailed(true)}
    />
  )
}
