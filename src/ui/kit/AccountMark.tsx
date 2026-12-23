import type { CSSProperties } from 'react'
import type { ColorName, AccountLook } from '@/server/money/types.ts'
import styles from './AccountMark.module.scss'
import { SpotIcon } from './SpotIcon.tsx'

type Props = {
  account: AccountLook & {
    id: string
    /** The hash of the account's own picture, if it has one (R-29). */
    picture: string | null
  }
}

/** Where an account's own picture is served; the hash makes a new picture a new address. */
export const pictureUrl = (accountId: string, hash: string) =>
  `/api/pictures/${accountId}?v=${hash}`

/** A picture as a round badge over the account's spot. Decorative: what is beside it names the account. */
export function PictureBadge({ src, tint }: { src: string; tint: ColorName }) {
  return (
    <span
      className={styles.badge}
      style={{ '--tint': `var(--${tint})` } as CSSProperties}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- private, already small (ADR 0013) */}
      <img src={src} alt="" width={27} height={27} decoding="async" />
    </span>
  )
}

/** An account in a row: its own picture, or its drawn icon in its colour. */
export function AccountMark({ account }: Props) {
  return account.picture ? (
    <PictureBadge
      src={pictureUrl(account.id, account.picture)}
      tint={account.color}
    />
  ) : (
    <SpotIcon name={account.icon} tint={account.color} />
  )
}
