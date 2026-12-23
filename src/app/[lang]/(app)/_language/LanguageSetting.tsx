'use client'

import { useOptimistic, useTransition } from 'react'
import { LANGUAGES, type Language } from '@/server/language.ts'
import { Segmented } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { setLanguageAction } from './actions.ts'

/**
 * English or Czech, for the account on every device (R-25). Saved at once; then the page loads
 * again, because an open one keeps its language (ADR 0016).
 */
export function LanguageSetting() {
  const { t, language } = useWords()
  const { notify } = useQuickAdd()
  const [shown, setShown] = useOptimistic(language)
  const [pending, startTransition] = useTransition()

  function choose(next: Language) {
    if (next === shown) return
    startTransition(async () => {
      setShown(next)
      try {
        const result = await setLanguageAction(next)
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

  return (
    <Segmented<Language>
      label={t.settings.language}
      value={shown}
      onChange={choose}
      disabled={pending}
      options={LANGUAGES.map((value) => ({
        value,
        label: t.settings.languages[value],
      }))}
    />
  )
}
