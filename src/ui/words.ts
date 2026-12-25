import { languageOf, type Language, type Version } from '@/server/language.ts'
import { formatsFor, type Formats } from './format.ts'
import { messages, type Messages } from './messages/index.ts'

/**
 * Everything that depends on the page's version: the texts (`t`), the formatters and the order of
 * names.
 */
export type Words = Formats & {
  version: Version
  language: Language
  t: Messages
}

const made = new Map<Version, Words>()

export function wordsFor(version: Version): Words {
  let words = made.get(version)
  if (!words) {
    words = {
      ...formatsFor(version),
      version,
      language: languageOf(version),
      t: messages[version],
    }
    made.set(version, words)
  }
  return words
}
