import type { AccountLook } from '@/server/money/types.ts'
import { AccountPicture } from './AccountPicture.tsx'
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

/** An account in a row or a chip: its own picture, or its drawn icon in its colour. */
export function AccountMark({ account }: Props) {
  if (!account.picture)
    return <SpotIcon name={account.icon} tint={account.color} />
  const src = pictureUrl(account.id, account.picture)
  return (
    <AccountPicture
      key={src}
      src={src}
      icon={account.icon}
      color={account.color}
    />
  )
}
