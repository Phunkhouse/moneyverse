import { applyKey } from '@/ui/kit/Keypad.tsx'

/** The signs as they are typed and kept in the text; `SHOWN` is how they read. */
export const SIGNS = ['-', '+', '*', '/'] as const
export type Sign = (typeof SIGNS)[number]

const SHOWN: Record<Sign, string> = { '-': '−', '+': '+', '*': '×', '/': '÷' }
/** As many numbers as anyone adds up on a phone; it keeps the arithmetic small. */
const MAX_NUMBERS = 20
/** What the keypad can type: nine digits before the decimal mark. */
export const MAX_MINOR = 999_999_999_99

export const isSign = (key: string): key is Sign =>
  (SIGNS as readonly string[]).includes(key)

/** Whether the typed text is a calculation, such as "600-200", and not just an amount. */
export const isCalculation = (text: string) => /[-+*/]/.test(text)

/** "600-200,5" → ["600", "-", "200,5"]: numbers and the signs between them. */
const partsOf = (text: string) => text.split(/([-+*/])/)

/** Keypad text to minor units: "129,5" → 12950. */
export function textToMinor(text: string) {
  if (!text) return 0
  const [whole, fraction = ''] = text.split(',')
  return Number(whole || '0') * 100 + Number(fraction.padEnd(2, '0'))
}

/** Applies a key as `applyKey` does, to the last number; a sign starts another one. */
export function applyCalculationKey(text: string, key: string): string {
  if (isSign(key)) {
    if (!text) return text
    // A sign after a sign replaces it, and a decimal mark without decimals goes.
    const before = text.replace(/[-+*/,]$/, '')
    return partsOf(before).length >= MAX_NUMBERS * 2 - 1 ? text : before + key
  }
  const last = partsOf(text).at(-1)!
  // Nothing after the sign: backspace takes the sign.
  if (!last && (key === '⌫' || key === 'Backspace')) return text.slice(0, -1)
  return text.slice(0, text.length - last.length) + applyKey(last, key)
}

/**
 * The result in minor units, rounded once at the end, halves away from zero; null when it divides
 * by zero. × and ÷ come before + and −. A sign at the end, still without its number, is left out.
 * Exact: fractions of whole numbers, never floats.
 */
export function resultOf(text: string): number | null {
  const parts = partsOf(text)
  if (parts.length > 1 && !parts.at(-1)) parts.splice(-2)
  const HUNDRED = BigInt(100)
  const minor = (part: string) => BigInt(textToMinor(part))

  // The sum so far and the product being worked out, each as a fraction.
  let [sum, sumOver] = [BigInt(0), BigInt(1)]
  let [product, over] = [minor(parts[0]), HUNDRED]
  const addProduct = () => {
    sum = sum * over + product * sumOver
    sumOver *= over
  }
  for (let i = 1; i < parts.length; i += 2) {
    const next = minor(parts[i + 1])
    if (parts[i] === '*') {
      product *= next
      over *= HUNDRED
    } else if (parts[i] === '/') {
      if (!next) return null
      product *= HUNDRED
      over *= next
    } else {
      addProduct()
      product = parts[i] === '-' ? -next : next
      over = HUNDRED
    }
  }
  addProduct()

  const size = sum < 0 ? -sum : sum
  const rounded = Number(
    (size * HUNDRED * BigInt(2) + sumOver) / (sumOver * BigInt(2)),
  )
  return sum < 0 && rounded ? -rounded : rounded
}

/** A result as keypad text, whose size only is kept: 30000 → "300", 8571 → "85,71". */
export function minorToAmount(minor: number): string {
  const [size, cents] = [Math.abs(minor), Math.abs(minor) % 100]
  const whole = String(Math.floor(size / 100))
  return cents ? `${whole},${String(cents).padStart(2, '0')}` : whole
}

/** The calculation as it is shown over its result: "600 − 200,50". */
export const showCalculation = (
  text: string,
  showNumber: (number: string) => string,
) =>
  partsOf(text)
    .map((part) => (isSign(part) ? SHOWN[part] : part && showNumber(part)))
    .join(' ')
    .trim()

export { SHOWN as SHOWN_SIGNS }
