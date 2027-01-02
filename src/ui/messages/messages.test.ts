import { describe, expect, it } from 'vitest'
import { messages } from './index.ts'

type Said = Map<string, string>

/** Every text of a language by its place in the list; those with a value get an example. */
function said(value: unknown, path = '', all: Said = new Map()): Said {
  if (typeof value === 'string') all.set(path, value)
  else if (typeof value === 'function')
    for (const n of [0, 1, 2, 5]) {
      const example =
        path === 'data.imported'
          ? [{ accounts: n, categories: n, transactions: n, monthValues: n }]
          : [n, n]
      // Texts about a name or a month take a string, the others a number: one of them fits.
      for (const args of [example, ['X', 'X'], ['X', n], ['X', ['X']]])
        try {
          all.set(`${path}(${args})`, value(...args))
        } catch {
          // Not what this text takes.
        }
    }
  else if (value && typeof value === 'object')
    for (const [key, inner] of Object.entries(value))
      said(inner, path ? `${path}.${key}` : key, all)
  return all
}

const en = said(messages.en)
const cs = said(messages.cs)

// The same in both languages: names, signs and words both use.
const SAME = [
  /^app\.name$/,
  /^settings\.languages\./,
  /^data\.title$/,
  /^accounts\.lessThan\(/,
  /^icons\.euro$/,
  /^accounts\.types\.private_debt$/,
  /^values\.last\(/,
  /^recurring\.about\(/,
  /^charts\.averageIs\(/,
  /^charts\.worth\.(periods\.\d\.short$|on\()/,
  /^budgets\.blockOf\(/,
  /^plan\.title$/,
  /^quickAdd\.signs\.[-+]$/,
]

describe('how often a payment repeats', () => {
  it('counts in months, and in years when they are whole', () => {
    const said = (language: 'cs' | 'en') =>
      [1, 2, 5, 12, 18, 24, 60].map(messages[language].recurring.every)
    expect(said('cs')).toEqual([
      'Každý měsíc',
      'Každé 2 měsíce',
      'Každých 5 měsíců',
      'Každý rok',
      'Každých 18 měsíců',
      'Každé 2 roky',
      'Každých 5 let',
    ])
    expect(said('en')).toEqual([
      'Monthly',
      'Every 2 months',
      'Every 5 months',
      'Yearly',
      'Every 18 months',
      'Every 2 years',
      'Every 5 years',
    ])
  })
})

describe('the English texts', () => {
  it('have no Czech left in them', () => {
    const czech = [...en].filter(
      ([path, text]) =>
        path !== 'settings.languages.cs' &&
        /[ěščřžýáíéóúůďťň]/i.test(text.replaceAll('ČNB', '')),
    )
    expect(czech).toEqual([])
    const copied = [...en].filter(
      ([path, text]) =>
        cs.get(path) === text && !SAME.some((same) => same.test(path)),
    )
    expect(copied).toEqual([])
  })

  it('count and order in English', () => {
    const { month, outbox, budgets, values, transactions } = messages.en
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 28].map(month.from)).toEqual(
      ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th']
        .concat(['21st', '22nd', '23rd', '28th'])
        .map((day) => `From the ${day}`),
    )
    expect([0, 1, 1284].map(transactions.count)).toEqual([
      '0 entries',
      '1 entry',
      '1\u00a0284 entries',
    ])
    // With commas chosen, the texts follow (MON-112).
    const comma = messages['en-comma']
    expect(comma.transactions.count(1284)).toBe('1,284 entries')
    expect(messages.en.forms.amountInvalid).toContain('1\u00a0234.50')
    expect(comma.forms.amountInvalid).toContain('1,234.50')
    expect([0, 1, 2].map(budgets.daysToGo)).toEqual([
      'last day of the month',
      '1 day to go',
      '2 days to go',
    ])
    expect([1, 3].map((n) => values.due('November', n))).toEqual([
      '1 investment needs its November value.',
      '3 investments need their November value.',
    ])
    expect([1, 2].map(outbox.refusedCount)).toEqual([
      'The server didn’t accept 1 entry. Edit or delete it.',
      'The server didn’t accept 2 entries. Edit or delete them.',
    ])
  })
})
