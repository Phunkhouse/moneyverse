'use client'

import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import {
  DEFAULT_LANGUAGE,
  HIDDEN,
  HIDE_COOKIE,
  pageVersion,
  type PageVersion,
} from '@/server/language.ts'
import { wordsFor, type Words } from './words.ts'

const PageContext = createContext<PageVersion>(DEFAULT_LANGUAGE)

/** Tells every component in the browser the page's language, number format and if numbers show. */
export function LanguageProvider({
  page,
  children,
}: {
  page: PageVersion
  children: ReactNode
}) {
  return <PageContext value={page}>{children}</PageContext>
}

const never = () => () => {}
const hiddenHere = () =>
  document.cookie.split('; ').includes(`${HIDE_COOKIE}=${HIDDEN}`)

/**
 * For the offline page, which the device stored once and for everyone: whether numbers are hidden
 * comes from the device (MON-145). It draws no amount before that is known.
 */
export function HiddenAsOnDevice({ children }: { children: ReactNode }) {
  const { version } = useWords()
  const hidden = useSyncExternalStore(never, hiddenHere, () => true)
  return (
    <LanguageProvider page={pageVersion(version, hidden)}>
      {children}
    </LanguageProvider>
  )
}

/** The page's texts and formatters. Import it from `#words` (see use-words.server.ts). */
export function useWords(): Words {
  return wordsFor(useContext(PageContext))
}
