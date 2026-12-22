'use client'

import { useActionState } from 'react'
import { Banner, Button, FileField } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import { importAction, type ImportState } from './actions.ts'
import styles from './data.module.scss'

const idle: ImportState = { status: 'idle' }

export function ImportForm() {
  const [state, action, pending] = useActionState(importAction, idle)
  return (
    <form action={action} className={styles.stack}>
      <p className={styles.muted}>{cs.data.importBody}</p>
      <FileField
        label={cs.data.fileLabel}
        name="file"
        accept="application/json,.json"
      />
      {state.status === 'error' && (
        <Banner tone="problem">{state.message}</Banner>
      )}
      {state.status === 'ok' && <Banner tone="done">{state.message}</Banner>}
      <Button
        type="submit"
        variant="ghost"
        busy={pending}
        className={styles.start}
      >
        {cs.data.importButton}
      </Button>
    </form>
  )
}
