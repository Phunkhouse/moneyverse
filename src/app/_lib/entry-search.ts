// What quick add's search finds beside categories (MON-113), and how it shows a match. Runs in the
// browser, on what quick add was given, so it works without a connection too.
import { plainText, searchFor } from '@/server/money/search.ts'

/**
 * The past descriptions a typed text finds, whatever its case and accents: those that start with
 * it, then those with its words inside. Each part keeps the order given.
 */
export function findDescriptions<D extends { what: string }>(
  all: readonly D[],
  query: string,
): D[] {
  const typed = plainText(query)
  const matches = searchFor(typed)
  const starts = (one: D) => plainText(one.what).startsWith(typed)
  const found = all.filter((one) => starts(one) || matches([one.what]))
  return [...found.filter(starts), ...found.filter((one) => !starts(one))]
}

/**
 * Which group's first match Enter takes: a description that starts with the typed text, else a
 * category that does, else the first one there is.
 */
export function bestMatch(
  descriptions: readonly { what: string }[],
  categories: readonly { name: string }[],
  query: string,
): 'description' | 'category' | null {
  const typed = plainText(query)
  const [description, category] = [descriptions[0], categories[0]]
  if (description && plainText(description.what).startsWith(typed))
    return 'description'
  if (category && plainText(category.name).startsWith(typed)) return 'category'
  return description ? 'description' : category ? 'category' : null
}

/** A text in parts, with the first place of each typed word marked. */
export function markMatches(
  text: string,
  query: string,
): { text: string; match: boolean }[] {
  const letters = [...text.normalize('NFC')]
  // The plain text letter by letter, and which letter each of its characters comes from.
  let plain = ''
  const from: number[] = []
  letters.forEach((letter, index) => {
    const one = /\s/.test(letter) ? ' ' : plainText(letter)
    plain += one
    for (let n = 0; n < one.length; n++) from.push(index)
  })
  const marked = new Set<number>()
  for (const word of plainText(query).split(' ').filter(Boolean)) {
    const at = plain.indexOf(word)
    if (at >= 0)
      for (const index of from.slice(at, at + word.length)) marked.add(index)
  }
  const parts: { text: string; match: boolean }[] = []
  letters.forEach((letter, index) => {
    const match = marked.has(index)
    const last = parts.at(-1)
    if (last?.match === match) last.text += letter
    else parts.push({ text: letter, match })
  })
  return parts
}
