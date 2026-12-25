'use client'

import { useOptimistic, useTransition } from 'react'
import { LANGUAGES, type Language } from '@/server/language.ts'
import { formatsFor, type IsoDate } from '@/ui/format.ts'
import { ChoiceCards } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { setLanguageAction } from './actions.ts'
import styles from './language.module.scss'

/** A date and a number in a language, to show what changes with it. */
function sample(language: Language) {
  const { formatDayMonth, formatAmount } = formatsFor(language)
  return `${formatDayMonth('2026-11-26' as IsoDate)} · ${formatAmount(123_450)}`
}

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
    <div className={styles.ground}>
      <ChoiceCards<Language>
        label={t.settings.language}
        value={shown}
        onValueChange={choose}
        disabled={pending}
        sideBySide
        options={LANGUAGES.map((value) => ({
          value,
          label: t.settings.languages[value],
          hint: sample(value),
        }))}
      />
    </div>
  )
}
