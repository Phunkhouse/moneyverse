'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { DEFAULT_LANGUAGE, type Version } from '@/server/language.ts'
import { wordsFor, type Words } from './words.ts'

const VersionContext = createContext<Version>(DEFAULT_LANGUAGE)

/** Tells every component in the browser the page's language and number format. */
export function LanguageProvider({
  version,
  children,
}: {
  version: Version
  children: ReactNode
}) {
  return <VersionContext value={version}>{children}</VersionContext>
}

/** The page's texts and formatters. Import it from `#words` (see use-words.server.ts). */
export function useWords(): Words {
  return wordsFor(useContext(VersionContext))
}
