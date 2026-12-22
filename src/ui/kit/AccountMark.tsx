import type { AccountLook } from '@/server/money/types.ts'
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

/** A picture on its white tile, in light and dark. Decorative: what is beside it names the account. */
export function PictureTile({ src }: { src: string }) {
  return (
    <span className={styles.tile} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- private, already small (ADR 0013) */}
      <img src={src} alt="" width={26} height={26} decoding="async" />
    </span>
  )
}

/** An account in a row: its own picture, or its drawn icon in its colour. */
export function AccountMark({ account }: Props) {
  return account.picture ? (
    <PictureTile src={pictureUrl(account.id, account.picture)} />
  ) : (
    <SpotIcon name={account.icon} tint={account.color} />
  )
}
