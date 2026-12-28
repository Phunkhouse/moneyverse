'use client'

import { useOptimistic, useTransition } from 'react'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'

/**
 * A choice that changes the page's version, saved at once. An open page keeps its version, so it
 * then loads again (ADR 0016).
 */
export function useReloadingChoice<V extends string | boolean>(
  current: V,
  save: (
    value: V,
  ) => Promise<{ status: 'ok' } | { status: 'error'; message: string }>,
) {
  const { t } = useWords()
  const { notify } = useQuickAdd()
  const [value, setShown] = useOptimistic(current)
  const [disabled, startTransition] = useTransition()

  function onValueChange(next: V) {
    if (next === value) return
    startTransition(async () => {
      setShown(next)
      try {
        const result = await save(next)
        if (result.status === 'error') {
          notify({ message: result.message, problem: true })
          return
        }
      } catch {
        notify({ message: t.forms.failed, problem: true })
        return
      }
      location.reload()
      // Keeps the choice shown and locked until the page is gone.
      await new Promise(() => {})
    })
  }

  return { value, onValueChange, disabled }
}
