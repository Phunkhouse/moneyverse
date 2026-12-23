import { lang } from 'next/root-params'
import { cache, use } from 'react'
import { DEFAULT_LANGUAGE, isLanguage } from '@/server/language.ts'
import { wordsFor, type Words } from './words.ts'

// `#words` (package.json, "imports") is this file in Server Components, which have no context, and
// use-words.client.tsx in the browser. So a component of the kit works in both.

/** For an async Server Component or what it calls. Not for a server action: see action-words.ts. */
export const getWords = cache(async (): Promise<Words> => {
  const language = await lang()
  return wordsFor(isLanguage(language) ? language : DEFAULT_LANGUAGE)
})

export function useWords(): Words {
  return use(getWords())
}
