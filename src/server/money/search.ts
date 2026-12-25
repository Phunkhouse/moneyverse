// Finding transactions by text (R-6). Pure, so the list filters as one types and the server sums
// exactly the same entries.

/** The longest query taken; longer ones are cut. */
export const SEARCH_MAX_LENGTH = 100

/** The query without what changes nothing: case and extra spaces. Empty means no search. */
export const tidyQuery = (query: string) =>
  query
    .slice(0, SEARCH_MAX_LENGTH)
    .normalize('NFC')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')

/** For comparing names: lower case, single spaces and no accents. */
export const plainText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')

/**
 * One word as a pattern over decomposed text. A letter typed without its accent finds both, so
 * "kava" finds "Káva" and "kavárna"; one typed with it means it, so "káva" finds only "Káva".
 */
function pattern(word: string): RegExp {
  const letters = [...word].map((letter) => {
    const typed = letter.normalize('NFD')
    const literal = typed.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')
    return typed === letter ? `${literal}\\p{M}*` : literal
  })
  return new RegExp(letters.join(''), 'u')
}

/** Whether every word of the query is somewhere in the texts, each in any of them. */
export function searchFor(
  query: string,
): (texts: readonly (string | null)[]) => boolean {
  const patterns = tidyQuery(query).split(' ').filter(Boolean).map(pattern)
  return (texts) => {
    const all = texts.filter(Boolean).join('\n').normalize('NFD').toLowerCase()
    return patterns.every((word) => word.test(all))
  }
}
