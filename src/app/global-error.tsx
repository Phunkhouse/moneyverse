'use client'

import './globals.scss'
import { LANGUAGE_COOKIE, languageFor, PAGE_LANG } from '@/server/language.ts'
import { LanguageProvider } from '@/ui/use-words.client.tsx'
import { wordsFor } from '@/ui/words.ts'
import { ErrorView } from './_components/ErrorView.tsx'

// Replaces the root layout when it fails, so it brings its own document (Next 16 global-error)
// and reads the language from the device.
export default function GlobalError(props: {
  error: unknown
  retry: () => void
}) {
  const remembered =
    typeof document === 'undefined'
      ? undefined
      : new RegExp(`(?:^|; )${LANGUAGE_COOKIE}=(\\w+)`).exec(
          document.cookie,
        )?.[1]
  const language = languageFor(
    remembered,
    typeof navigator === 'undefined' ? null : navigator.language,
  )
  return (
    <html lang={PAGE_LANG[language]} suppressHydrationWarning>
      <body>
        <title>{wordsFor(language).t.error.title}</title>
        <LanguageProvider language={language}>
          <ErrorView {...props} />
        </LanguageProvider>
      </body>
    </html>
  )
}
