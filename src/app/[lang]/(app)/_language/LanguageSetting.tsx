'use client'

import { useId } from 'react'
import {
  LANGUAGES,
  languageOf,
  NUMBER_FORMATS,
  versionFor,
  type Language,
  type NumberFormat,
} from '@/server/language.ts'
import { formatsFor, type IsoDate } from '@/ui/format.ts'
import { ChoiceCards } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { setLanguageAction, setNumberFormatAction } from './actions.ts'
import styles from './language.module.scss'
import { useReloadingChoice } from './useReloadingChoice.ts'

/** English or Czech (R-25). */
export function LanguageSetting() {
  const { t, version, language } = useWords()
  const choice = useReloadingChoice<Language>(language, setLanguageAction)

  /** A date and a number, to show what changes with a language; the page's own as they are. */
  function sample(of: Language) {
    const { formatDayMonth, formatAmount } = formatsFor(
      of === languageOf(version) ? version : of,
    )
    return `${formatDayMonth('2026-11-26' as IsoDate)} · ${formatAmount(123_450)}`
  }

  return (
    <>
      <div className={styles.ground}>
        <ChoiceCards<Language>
          {...choice}
          label={t.settings.language}
          sideBySide
          options={LANGUAGES.map((value) => ({
            value,
            label: t.settings.languages[value],
            hint: sample(value),
          }))}
        />
      </div>
      {/* The Czech comma starts the decimals, so there is nothing to choose. */}
      {language === 'en' && <NumberFormatSetting />}
    </>
  )
}

/** A space or a comma between thousands in English (MON-112). */
function NumberFormatSetting() {
  const { t, version } = useWords()
  const title = useId()
  const choice = useReloadingChoice<NumberFormat>(
    version === 'en-comma' ? 'comma' : 'space',
    setNumberFormatAction,
  )
  return (
    <section aria-labelledby={title} className={styles.numbers}>
      <h3 id={title}>{t.settings.numberFormat}</h3>
      <div className={styles.ground}>
        <ChoiceCards<NumberFormat>
          {...choice}
          label={t.settings.numberFormat}
          sideBySide
          options={NUMBER_FORMATS.map((value) => ({
            value,
            label: formatsFor(versionFor('en', value)).formatAmount(12_106_000),
            hint: t.settings.numberFormats[value],
          }))}
        />
      </div>
    </section>
  )
}
