'use client'

import { useState, useTransition } from 'react'
import type { FormState } from '@/app/_lib/forms.ts'
import { Banner, Button, IconButton, Note, Sheet } from '@/ui/kit/index.ts'
import { EditIcon } from '@/ui/kit/icons.tsx'
import type {
  AccountLook,
  AccountType,
  Currency,
} from '@/server/money/types.ts'
import { useWords } from '#words'
import styles from './account.module.scss'
import { AccountForm } from '../AccountForm.tsx'
import type { OtherPicture } from '../PicturePicker.tsx'
import { setAccountArchivedAction, updateAccountAction } from '../actions.ts'

type Props = {
  today: string
  account: {
    id: string
    name: string
    type: AccountType
    currency: Currency
    opening: string
    openedOn: string
    archived: boolean
    picture: string | null
    pictureWebsite: string | null
  } & AccountLook
  otherPictures: OtherPicture[]
  /** The balance archiving would take out of net worth; 0 when it takes nothing (MON-68). */
  leaving: number
}

/** The pencil in the top bar: the account's form, and archiving below it. */
export function AccountActions({
  today,
  account,
  otherPictures,
  leaving,
}: Props) {
  const { t, formatMoney } = useWords()

  const [editing, setEditing] = useState(false)
  const [archiving, startArchiving] = useTransition()
  const [result, setResult] = useState<FormState | null>(null)
  const open = () => {
    // A failed archiving from last time says nothing about this one.
    setResult(null)
    setEditing(true)
  }
  const archive = () =>
    startArchiving(async () => {
      const next = await setAccountArchivedAction(account.id, !account.archived)
      setResult(next)
      if (next.status !== 'error') setEditing(false)
    })
  return (
    <>
      <IconButton label={t.accounts.editTitle} onClick={open}>
        <EditIcon />
      </IconButton>
      <Sheet
        open={editing}
        onClose={() => setEditing(false)}
        title={t.accounts.editTitle}
      >
        <AccountForm
          action={updateAccountAction}
          account={account}
          otherPictures={otherPictures}
          today={today}
          onDone={() => setEditing(false)}
        />
        <div className={styles.archive}>
          <Button variant="ghost" block busy={archiving} onClick={archive}>
            {account.archived ? t.common.unarchive : t.common.archive}
          </Button>
          {leaving !== 0 && (
            <Note>
              {t.accounts.archivingLeaves(
                formatMoney(leaving, account.currency),
              )}
            </Note>
          )}
          {result?.status === 'error' && (
            <Banner tone="problem">{result.message}</Banner>
          )}
        </div>
      </Sheet>
    </>
  )
}
