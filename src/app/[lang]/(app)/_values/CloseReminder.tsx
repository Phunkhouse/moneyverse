'use client'

import { useTransition, type MouseEvent } from 'react'
import { IconButton } from '@/ui/kit/IconButton.tsx'
import { CloseIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { closeReminderAction } from './actions.ts'
import styles from './reminder.module.scss'

/** Closes the values reminder until the next month's values are due (MON-73), with Undo. */
export function CloseReminder({
  months: [asked, next],
}: {
  /** The month asked about, and the one whose end brings the reminder back. */
  months: [string, string]
}) {
  const { t, formatMonthName } = useWords()
  const { notify } = useQuickAdd()
  const [pending, startTransition] = useTransition()

  function close(event: MouseEvent<HTMLButtonElement>) {
    if (pending) return
    // The button goes away with the card, so the focus moves to the page's content.
    const content = event.currentTarget.closest<HTMLElement>('[tabindex="-1"]')
    startTransition(async () => {
      const result = await closeReminderAction(asked)
      if (result.status === 'error') {
        notify({ message: result.message, problem: true })
        return
      }
      content?.focus({ preventScroll: true })
      notify({
        message: t.values.closed(formatMonthName(next)),
        undo: async () => {
          const undone = await closeReminderAction(null)
          return undone.status === 'ok'
            ? { message: t.quickAdd.undone }
            : { message: undone.message, problem: true }
        },
      })
    })
  }

  return (
    <IconButton
      className={styles.close}
      label={t.values.close}
      onClick={close}
      aria-disabled={pending}
    >
      <CloseIcon />
    </IconButton>
  )
}
