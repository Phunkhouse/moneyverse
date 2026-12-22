import type { Language } from '@/server/language.ts'
import { formatsFor, type Formats } from './format.ts'
import { messages, type Messages } from './messages/index.ts'

/** Everything that depends on the language: the texts (`t`), the formatters and the order of names. */
export type Words = Formats & { language: Language; t: Messages }

const made = new Map<Language, Words>()

export function wordsFor(language: Language): Words {
  let words = made.get(language)
  if (!words) {
    words = { ...formatsFor(language), language, t: messages[language] }
    made.set(language, words)
  }
  return words
}
