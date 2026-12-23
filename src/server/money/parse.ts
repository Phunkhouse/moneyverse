import type { Language } from '../language.ts'
import { MoneyError } from './types.ts'

const AMOUNT = /^([+-]?)(\d{1,15})(?:[.,](\d{1,2}))?$/

/**
 * The commas that separate thousands in a language: in English one followed by exactly three
 * digits, so "1,234" is 1234 while "1,50" is still 1.50. In Czech none: "1,234" is more likely a
 * slip than a thousand, so it is refused (ADR 0016).
 */
export function thousandsIn(language: Language): RegExp {
  return language === 'en' ? /,(?=\d{3}(?!\d))/g : /(?!)/g
}

/**
 * Parses an amount typed in Czech or plain form into minor units: "1 234,50" → 123450,
 * "-9 500" → -950000, "12.5" → 1250. Spaces (also non-breaking) separate thousands; a comma or a
 * dot starts the decimals, at most two. Signs: "-", "−" (minus) or "+". Returns null for empty input.
 * `language` is the one it was typed in; the app's own plain text ("1234.5") needs none.
 */
export function parseAmount(
  text: unknown,
  language: Language = 'cs',
): number | null {
  if (typeof text !== 'string') return null
  const compact = text
    .trim()
    .replace(/−/g, '-')
    .replace(/[\s  ]/g, '')
  if (compact === '') return null
  const match = AMOUNT.exec(compact.replace(thousandsIn(language), ''))
  if (!match) throw new MoneyError('INVALID', 'Not an amount')
  const [, sign, whole, fraction = ''] = match
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  if (!Number.isSafeInteger(minor))
    throw new MoneyError('INVALID', 'Amount is out of range')
  return sign === '-' ? 0 - minor : minor
}
