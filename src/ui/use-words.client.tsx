'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { DEFAULT_LANGUAGE, type Language } from '@/server/language.ts'
import { wordsFor, type Words } from './words.ts'

const LanguageContext = createContext<Language>(DEFAULT_LANGUAGE)

/** Tells every component in the browser the page's language. */
export function LanguageProvider({
  language,
  children,
}: {
  language: Language
  children: ReactNode
}) {
  return <LanguageContext value={language}>{children}</LanguageContext>
}

/** The page's texts and formatters. Import it from `#words` (see use-words.server.ts). */
export function useWords(): Words {
  return wordsFor(useContext(LanguageContext))
}
