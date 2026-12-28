import { describe, expect, it } from 'vitest'
import { CURRENCIES as SERVER_CURRENCIES } from '../server/money/types.ts'
import {
  CURRENCIES,
  formatsFor,
  splitAmount,
  todayInPrague,
  type IsoDate,
} from './format.ts'
import { messages } from './messages/index.ts'

const {
  currencySymbol,
  formatAmount,
  formatCompact,
  formatPercent,
  formatDate,
  formatDayLong,
  formatDayMonth,
  formatDayShort,
  formatMonthLong,
  formatMonthName,
  formatMonthShort,
  formatMoney,
  formatMonth,
} = formatsFor('cs')

// cs-CZ separates thousands and the currency with non-breaking spaces; compare with plain ones.
const plain = (text: string) => text.replace(/[  ]/g, ' ')

describe('splitAmount', () => {
  const cs = formatsFor('cs')
  const en = formatsFor('en')
  const signed = { signed: true }

  it.each([
    [en.formatMoney(123_456_789, 'CZK'), ['', '', '1 234 567', '.89', ' Kč']],
    [en.formatMoney(123_400, 'CZK'), ['', '', '1 234', '', ' Kč']],
    [en.formatMoney(-5_180_000, 'CZK'), ['-', '', '51 800', '', ' Kč']],
    [en.formatMoney(-123_600, 'EUR'), ['-', '€', '1 236', '.00', '']],
    [en.formatMoney(2_845_000, 'USD', signed), ['+', '$', '28 450', '.00', '']],
    [cs.formatMoney(123_456_789, 'CZK'), ['', '', '1 234 567', ',89', ' Kč']],
    [cs.formatMoney(-123_600, 'EUR'), ['-', '', '1 236', ',00', ' €']],
    [cs.formatMoney(2_845_000, 'USD'), ['', '', '28 450', ',00', ' US$']],
    // As typed in quick add.
    ['0\u00a0Kč', ['', '', '0', '', ' Kč']],
    ['12.\u00a0€', ['', '', '12', '.', ' €']],
    ['12,5\u00a0Kč', ['', '', '12', ',5', ' Kč']],
  ])('splits %s, losing nothing', (text, parts) => {
    const split = Object.values(splitAmount(text))
    expect(split.map(plain)).toEqual(parts)
    expect(split.join('')).toBe(text)
  })
})

describe('markThousands', () => {
  it.each([
    ['', ''],
    ['0', '0'],
    ['999', '999'],
    ['1234', '1 234'],
    ['1234567.5', '1 234 567.5'],
    ['1234,', '1 234,'],
    ['0,1234', '0,1234'],
    ['\u2212123456', '\u2212123 456'],
  ])('writes %j as %j', (text, spaced) =>
    expect(plain(formatsFor('en').markThousands(text))).toBe(spaced),
  )
})

describe('formatMoney', () => {
  it.each([
    [123450, 'CZK', '1 234,50 Kč'],
    [123400, 'CZK', '1 234 Kč'],
    [5, 'CZK', '0,05 Kč'],
    [0, 'CZK', '0 Kč'],
    [-250000, 'CZK', '-2 500 Kč'],
    [123400, 'EUR', '1 234,00 €'],
    [-199, 'USD', '-1,99 US$'],
    [123456789012, 'CZK', '1 234 567 890,12 Kč'],
  ] as const)('%i minor units of %s is %s', (minor, currency, expected) => {
    expect(plain(formatMoney(minor, currency))).toBe(expected)
  })

  it('formats amounts beyond the float range exactly from bigint', () => {
    expect(plain(formatMoney(900719925474099312n, 'CZK'))).toBe(
      '9 007 199 254 740 993,12 Kč',
    )
  })

  it('uses the non-breaking spaces cs-CZ prescribes', () => {
    expect(formatMoney(123450, 'CZK')).toMatch(/^1 234,50 Kč$/)
  })

  it('can always show cents, never show them, or sign the amount', () => {
    expect(plain(formatMoney(123400, 'CZK', { decimals: 'always' }))).toBe(
      '1 234,00 Kč',
    )
    expect(plain(formatMoney(123450, 'CZK', { decimals: 'never' }))).toBe(
      '1 235 Kč',
    )
    expect(plain(formatMoney(123449, 'CZK', { decimals: 'never' }))).toBe(
      '1 234 Kč',
    )
    expect(plain(formatMoney(5000, 'CZK', { signed: true }))).toBe('+50 Kč')
    expect(plain(formatMoney(-5000, 'CZK', { signed: true }))).toBe('-50 Kč')
    expect(plain(formatMoney(0, 'CZK', { signed: true }))).toBe('0 Kč')
  })

  it('rejects amounts that are not whole minor units', () => {
    expect(() => formatMoney(12.5, 'CZK')).toThrow(RangeError)
    expect(() => formatMoney(Number.MAX_SAFE_INTEGER + 1, 'CZK')).toThrow(
      RangeError,
    )
  })
})

describe('formatAmount', () => {
  it('shows a field value without the currency', () => {
    expect(plain(formatAmount(31_250_000))).toBe('312 500')
    expect(plain(formatAmount(140_050))).toBe('1 400,50')
    expect(plain(formatAmount(-5))).toBe('-0,05')
    expect(plain(formatAmount(0))).toBe('0')
  })
})

describe('formatPercent', () => {
  it('writes shares and signed changes the Czech way', () => {
    expect(plain(formatPercent(0.031, { signed: true }))).toBe('+3,1 %')
    expect(plain(formatPercent(-0.06, { signed: true }))).toBe('-6 %')
    expect(plain(formatPercent(0.645, { digits: 0 }))).toBe('65 %')
  })
})

describe('formatCompact', () => {
  it('shortens axis labels the Czech way', () => {
    expect(plain(formatCompact(123_456_700, 'CZK'))).toBe('1,2 mil. Kč')
    expect(plain(formatCompact(0, 'CZK'))).toBe('0 Kč')
  })
})

describe('dates', () => {
  it('formats a day as 26. 11. 2026', () => {
    expect(plain(formatDate('2026-11-26'))).toBe('26. 11. 2026')
    expect(plain(formatDate('2027-01-05'))).toBe('5. 1. 2027')
  })

  it('formats long days and months in Czech', () => {
    expect(formatDayLong('2026-11-26')).toBe('Čtvrtek 26. listopadu')
    expect(formatMonth('2026-11-26')).toBe('listopad 2026')
    expect(plain(formatDayMonth('2026-11-30'))).toBe('30. listopadu')
    expect(formatMonthName('2026-10')).toBe('Říjen')
    expect(formatMonthShort('2026-11')).toBe('lis')
    expect(formatMonthLong('2026-11')).toBe('Listopad 2026')
  })

  it('gives a day in a list its year only when it is not this one', () => {
    const day = (iso: IsoDate) => plain(formatDayShort(iso, '2026-12-21'))
    expect(day('2026-11-26')).toBe('čt 26. listopadu')
    expect(day('2026-01-01')).toBe('čt 1. ledna')
    expect(day('2025-12-31')).toBe('st 31. prosince 2025')
    expect(day('2027-01-01')).toBe('pá 1. ledna 2027')
  })

  it('rejects days that do not exist', () => {
    expect(() => formatDate('2026-02-30')).toThrow(RangeError)
    expect(() => formatDate('26.11.2026' as never)).toThrow(RangeError)
  })

  it('takes today from Czech time, not UTC', () => {
    // 23:30 UTC on 26 November is already 27 November in Prague (CET, UTC+1).
    expect(todayInPrague(new Date('2026-11-26T23:30:00Z'))).toBe('2026-11-27')
    // 21:30 UTC on 30 June is 23:30 in Prague (CEST, UTC+2): still the 30th.
    expect(todayInPrague(new Date('2026-06-30T21:30:00Z'))).toBe('2026-06-30')
  })
})

describe('currencies', () => {
  it('shows the same symbols as formatMoney', () => {
    for (const currency of CURRENCIES) {
      expect(plain(formatMoney(100, currency))).toContain(
        currencySymbol(currency),
      )
    }
  })

  it('matches the money rules in src/server', () => {
    expect([...CURRENCIES]).toEqual([...SERVER_CURRENCIES])
  })
})

// ADR 0016: a space between thousands (MON-111), the koruna after the number, the euro and dollar sign in front.
describe('in English', () => {
  const en = formatsFor('en')

  it.each([
    [5_842_000, 'CZK', '58 420 Kč'],
    [123_450, 'CZK', '1 234.50 Kč'],
    [123_600, 'EUR', '€1 236.00'],
    [2_845_000, 'USD', '$28 450.00'],
    [-199, 'USD', '-$1.99'],
    [-250_000, 'CZK', '-2 500 Kč'],
  ] as const)('%i minor units of %s is %s', (minor, currency, expected) => {
    expect(plain(en.formatMoney(minor, currency))).toBe(expected)
  })

  it('signs, rounds and shortens amounts, shares and counts', () => {
    expect(plain(en.formatMoney(5_000, 'EUR', { signed: true }))).toBe(
      '+€50.00',
    )
    expect(plain(en.formatMoney(123_450, 'USD', { decimals: 'never' }))).toBe(
      '$1 235',
    )
    expect(plain(en.formatAmount(140_050))).toBe('1 400.50')
    expect(plain(en.formatPercent(0.031, { signed: true }))).toBe('+3.1%')
    expect(plain(en.formatCompact(123_456_700, 'CZK'))).toMatch(
      /^1\.2\s?[mM]n? Kč$/,
    )
    expect(plain(en.formatPercent(12.34))).toBe('1 234%')
    // The space never breaks a line.
    expect(en.formatCount(1_234_567)).toBe('1\u00a0234\u00a0567')
  })

  it('writes British dates', () => {
    expect(en.formatDate('2026-11-26')).toBe('26 November 2026')
    expect(en.formatDayLong('2026-11-26')).toBe('Thursday 26 November')
    expect(en.formatDayMonth('2026-11-30')).toBe('30 November')
    expect(en.formatDayShort('2025-12-31', '2026-12-21')).toBe(
      'Wed 31 December 2025',
    )
    expect(en.formatMonthName('2026-10')).toBe('October')
    expect(en.formatMonthLong('2026-11')).toBe('November 2026')
  })
})

describe('the order of names', () => {
  it('follows the language: Czech has č after c and ch after h', () => {
    const names = ['Dům', 'Čaj', 'Cukr', 'Chata', 'Hory']
    expect(names.toSorted(formatsFor('cs').compareNames)).toEqual([
      'Cukr',
      'Čaj',
      'Dům',
      'Hory',
      'Chata',
    ])
    expect(names.toSorted(formatsFor('en').compareNames)).toEqual([
      'Čaj',
      'Chata',
      'Cukr',
      'Dům',
      'Hory',
    ])
  })
})

describe('counts in words', () => {
  it('uses the three Czech forms and the two English ones', () => {
    const { cs, en } = messages
    expect([1, 3, 12].map(cs.charts.months)).toEqual([
      '1 měsíc',
      '3 měsíce',
      '12 měsíců',
    ])
    expect([1, 12].map(en.charts.months)).toEqual(['1 month', '12 months'])
  })
})

// The choice in Settings (MON-112): only the mark between thousands differs.
describe('in English with commas', () => {
  const comma = formatsFor('en-comma')

  it('writes a comma between thousands everywhere, and nothing else differently', () => {
    expect(plain(comma.formatMoney(123_456_789, 'CZK'))).toBe('1,234,567.89 Kč')
    expect(comma.formatMoney(-123_600, 'EUR')).toBe('-€1,236.00')
    expect(comma.formatAmount(140_050)).toBe('1,400.50')
    expect(comma.formatCount(1_284)).toBe('1,284')
    expect(comma.formatPercent(12.34)).toBe('1,234%')
    expect(comma.formatDate('2026-11-26')).toBe('26 November 2026')
    expect(comma.markThousands('1234567.5')).toBe('1,234,567.5')
    expect(comma.markThousands('1.2345')).toBe('1.2345')
  })

  it.each([
    [comma.formatMoney(123_456_789, 'CZK'), ['1,234,567', '.89']],
    [comma.formatMoney(123_400, 'CZK'), ['1,234', '']],
    [comma.formatMoney(2_845_000, 'USD'), ['28,450', '.00']],
  ])('splits %s at its decimals', (text, [whole, decimals]) =>
    expect(splitAmount(text)).toMatchObject({ whole, decimals }),
  )
})

// Shown to someone without the amounts (MON-145).
describe('with numbers hidden', () => {
  const en = formatsFor('en-hidden')
  const cs = formatsFor('cs-hidden')

  it('writes the same dots for any amount and share, with its sign and currency', () => {
    expect(plain(en.formatMoney(5, 'CZK'))).toBe('••• Kč')
    expect(plain(en.formatMoney(123_456_789, 'CZK'))).toBe('••• Kč')
    expect(en.formatMoney(-1_190, 'EUR')).toBe('-€•••')
    expect(en.formatMoney(2_845_000, 'USD', { signed: true })).toBe('+$•••')
    expect(plain(cs.formatMoney(123_650, 'EUR'))).toBe('••• €')
    expect(formatsFor('en-comma-hidden').formatMoney(-123_600, 'EUR')).toBe(
      '-€•••',
    )
    expect(en.formatAmount(140_050)).toBe('•••')
    expect(en.formatPercent(0.031, { signed: true })).toBe('+•••%')
    expect(plain(cs.formatPercent(12.34))).toBe('••• %')
  })

  it('does not say in a short amount that it is millions', () => {
    expect(plain(en.formatCompact(130_000_000, 'CZK'))).toBe('••• Kč')
    expect(plain(cs.formatCompact(130_000_000, 'CZK'))).toBe('••• Kč')
  })

  it('keeps dates, counts and what is typed', () => {
    expect(en.formatDate('2026-11-26')).toBe('26 November 2026')
    expect(plain(en.formatCount(1_284))).toBe('1 284')
    expect(plain(en.markThousands('1234.5'))).toBe('1 234.5')
  })

  it('splits into the same parts as a number', () => {
    expect(splitAmount(en.formatMoney(-1_190, 'EUR'))).toMatchObject({
      sign: '-',
      before: '€',
      whole: '•••',
      after: '',
    })
    expect(splitAmount(en.formatMoney(1_190, 'CZK'))).toMatchObject({
      before: '',
      whole: '•••',
      after: '\u00a0Kč',
    })
  })
})
