import type { CSSProperties, Ref } from 'react'
import type { ColorName } from '@/server/money/types.ts'
import styles from './PictureBadge.module.scss'

type Props = {
  src: string
  tint: ColorName
  ref?: Ref<HTMLImageElement>
  onError?: () => void
}

/** A picture as a round badge over the account's spot. Decorative: what is beside it names the account. */
export function PictureBadge({ src, tint, ref, onError }: Props) {
  return (
    <span
      className={styles.badge}
      style={{ '--tint': `var(--${tint})` } as CSSProperties}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- private, already small (ADR 0013) */}
      <img
        ref={ref}
        src={src}
        alt=""
        width={27}
        height={27}
        decoding="async"
        onError={onError}
      />
    </span>
  )
}
