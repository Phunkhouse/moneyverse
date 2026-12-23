'use client'

import { useActionState } from 'react'
import type { FormState } from '@/app/_lib/forms.ts'
import type { Deletion } from '@/server/money/delete-account.ts'
import { Banner, Button, TextField } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { deleteAccountAction } from '../actions.ts'
import styles from './account.module.scss'

const idle: FormState = { status: 'idle' }

/** What deleting the account takes and what stays, and its name to type first (ADR 0018). */
export function DeleteAccount({
  id,
  name,
  deletion,
  onCancel,
}: {
  id: string
  name: string
  deletion: Deletion
  onCancel: () => void
}) {
  const { t } = useWords()

  const [state, action, pending] = useActionState(deleteAccountAction, idle)
  const error = state.status === 'error' ? state : null
  return (
    <form action={action} className={styles.delete}>
      <input type="hidden" name="id" value={id} />
      <p>{t.accounts.delete.goes(deletion)}</p>
      {deletion.transfersKept > 0 && (
        <p>{t.accounts.delete.stays(deletion.transfersKept)}</p>
      )}
      <p>{t.accounts.delete.forGood}</p>
      <TextField
        key={error?.values?.name}
        label={t.accounts.delete.typeName(name)}
        name="name"
        defaultValue={error?.values?.name}
        error={error?.fields?.name}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        required
      />
      {error && !error.fields && (
        <Banner tone="problem">{error.message}</Banner>
      )}
      <div className={styles.buttons}>
        <Button variant="ghost" onClick={onCancel} disabled={pending}>
          {t.common.cancel}
        </Button>
        <Button variant="danger" type="submit" busy={pending}>
          {t.accounts.delete.button}
        </Button>
      </div>
    </form>
  )
}
