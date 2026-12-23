'use client'

import { useOptimistic, useTransition } from 'react'
import { Switch } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { setIncludeArchivedAction } from './actions.ts'

/**
 * Whether net worth and its charts count archived accounts (MON-68). One setting for Přehled, Účty
 * and Grafy, saved at once; shown where there is an archived account.
 */
export function IncludeArchived({ included }: { included: boolean }) {
  const { t } = useWords()

  const { notify } = useQuickAdd()
  const [shown, setShown] = useOptimistic(included)
  const [, startTransition] = useTransition()

  return (
    <Switch
      label={t.accounts.includeArchived}
      hint={t.accounts.includeArchivedHint}
      checked={shown}
      onCheckedChange={(next) =>
        startTransition(async () => {
          setShown(next)
          const result = await setIncludeArchivedAction(next)
          if (result.status === 'error')
            notify({ message: result.message, problem: true })
        })
      }
    />
  )
}
