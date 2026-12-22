'use client'

import { useState } from 'react'
import { Button, Sheet } from '@/ui/kit/index.ts'
import { PlusIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { HeaderAddButton } from '../_shell/HeaderAddButton.tsx'
import { AccountForm } from './AccountForm.tsx'
import { createAccountAction } from './actions.ts'

export function AddAccount({
  today,
  inHeader = false,
}: {
  today: string
  inHeader?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {inHeader ? (
        <HeaderAddButton
          label={cs.accounts.add}
          onClick={() => setOpen(true)}
        />
      ) : (
        <Button onClick={() => setOpen(true)}>
          <PlusIcon />
          <span>{cs.accounts.add}</span>
        </Button>
      )}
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
