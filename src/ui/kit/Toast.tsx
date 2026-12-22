'use client'

import { Snackbar } from '@subfloor/react'
import { useWords } from '#words'

type Props = {
  /** Shown as the words; change it to say in place what the action did. */
  message: string
  /** `problem` is an alert and stays until closed. */
  tone?: 'done' | 'problem'
  /**
   * One action such as Undo. After a press it goes, and the toast stays with focus on its close
   * button, so the caller changes `message` to say what it did (consumer-rules.md).
   */
  action?: { label: string; onClick: () => void }
  onClose: () => void
  /** How long a `done` toast stays; paused while hovered or focused. */
  duration?: number
}

/**
 * A passing message after an action, on Subfloor's Snackbar (ADR 0007). Its tone, action and
 * duration are read when it opens: render a new `key` for a different toast.
 */
export function Toast({
  message,
  tone = 'done',
  action,
  onClose,
  duration = 8000,
}: Props) {
  const { t } = useWords()

  return (
    <Snackbar
      tone={tone}
      timeout={duration}
      closeLabel={t.common.close}
      action={action && { ...action, then: 'stay' }}
      onClose={() => onClose()}
    >
      {message}
    </Snackbar>
  )
}
