import {
  languageOf,
  partsOf,
  type Language,
  type PageVersion,
  type Version,
} from '@/server/language.ts'
import { formatsFor, type Formats } from './format.ts'
import { messages, type Messages } from './messages/index.ts'

/**
 * Everything that depends on the page's version: the texts (`t`), the formatters and the order of
 * names.
 */
export type Words = Formats & {
  version: Version
  /** The version, and whether numbers are hidden. */
  page: PageVersion
  hidden: boolean
  /** The formatters that never hide a number: for a field and what is being typed in it. */
  exact: Formats
  language: Language
  t: Messages
}

const made = new Map<PageVersion, Words>()

export function wordsFor(page: PageVersion): Words {
  let words = made.get(page)
  if (!words) {
    const { version, hidden } = partsOf(page)
    words = {
      ...formatsFor(page),
      version,
      page,
      hidden,
      exact: formatsFor(version),
      language: languageOf(version),
      t: messages[version],
    }
    made.set(page, words)
  }
  return words
}
