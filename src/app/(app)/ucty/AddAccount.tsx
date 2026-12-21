'use client'

import { useState } from 'react'
import { Button, Sheet } from '@/ui/kit/index.ts'
import { PlusIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { AccountForm } from './AccountForm.tsx'
import styles from './accounts.module.scss'
import { createAccountAction } from './actions.ts'

export function AddAccount({
  today,
  inHeader = false,
}: {
  today: string
  /** In the top bar: quiet, and only the plus on a phone. */
  inHeader?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        variant={inHeader ? 'ghost' : 'primary'}
        className={inHeader ? styles.headerAdd : undefined}
        onClick={() => setOpen(true)}
      >
        <PlusIcon />
        <span>{cs.accounts.add}</span>
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={cs.accounts.addTitle}
      >
        {/* Success redirects to the new account, which closes the sheet. */}
        <AccountForm action={createAccountAction} today={today} />
      </Sheet>
    </>
  )
}
