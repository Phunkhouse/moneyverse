// Shared formatters (R-25, AC-16, ADR 0016). Every amount and date on screen goes through these;
// never build such strings by hand. A component gets them from `useWords()`, in its language.
import {
  languageOf,
  partsOf,
  type Language,
  type PageVersion,
  type Version,
} from '@/server/language.ts'

export const CURRENCIES = ['CZK', 'EUR', 'USD'] as const
export type Currency = (typeof CURRENCIES)[number]

const LOCALES: Record<Language, string> = { en: 'en-GB', cs: 'cs-CZ' }
// Minor units per major unit; all three currencies use cents (ADR 0003).
const MINOR_DIGITS = 2

type MoneyOptions = {
  /** `auto` (default) drops ",00" for whole CZK amounts, as in the prototype; EUR and USD keep cents. */
  decimals?: 'auto' | 'always' | 'never'
  /** Show "+" before positive amounts, for income and deltas. */
  signed?: boolean
}

/** Minor units as an exact decimal string ("-1234.50"), so no float ever touches the amount. */
function minorToDecimal(minor: bigint): `${number}` {
  const negative = minor < 0n
  const abs = negative ? -minor : minor
  const scale = 10n ** BigInt(MINOR_DIGITS)
  const whole = abs / scale
  const fraction = (abs % scale).toString().padStart(MINOR_DIGITS, '0')
  return `${negative ? '-' : ''}${whole}.${fraction}` as `${number}`
}

/** A calendar day as ISO `YYYY-MM-DD`; days carry no time zone. */
export type IsoDate = `${number}-${number}-${number}`

function parseIsoDate(day: IsoDate): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) throw new RangeError(`Not an ISO date: ${day}`)
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  )
  if (date.toISOString().slice(0, 10) !== day) {
    throw new RangeError(`Not a calendar day: ${day}`)
  }
  return date
}

const firstOf = (month: string) => parseIsoDate(`${month}-01` as IsoDate)

/** Between thousands: a space that never breaks a line, or the comma chosen in English (MON-112). */
const thousandsMark = (version: Version) =>
  version === 'en-comma' ? ',' : '\u00a0'

/** What stands for a hidden number: always as long, so that its size does not show (MON-145). */
export const DOTS = '•••'

/** A formatted amount's parts, for a large figure; together they are the same text. */
export function splitAmount(text: string) {
  // Up to two digits after the last mark are decimals: thousands have three.
  const [, sign, before, whole, decimals = '', after = ''] =
    /^([-−+]?)(\D*)(•••|\d.*?)([.,]\d{0,2})?(\s\D+)?$/u.exec(text) ??
    ([text, '', '', text] as const)
  return {
    sign,
    /** The currency where it comes first: "€". */
    before,
    whole,
    decimals,
    /** The currency where it comes last, with its space: " Kč". */
    after,
  }
}

function createFormats(version: Version) {
  const language = languageOf(version)
  const mark = thousandsMark(version)
  const locale = LOCALES[language]
  const english = language === 'en'
  const upperFirst = (text: string) =>
    text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)

  const numbers = new Map<string, Intl.NumberFormat>()
  /**
   * English has a space between thousands instead of its comma (owner, 2026-12-25, MON-111), a
   * form no locale has in every browser, unless the user chose the comma.
   */
  function formatNumber(
    value: number | `${number}`,
    options: Intl.NumberFormatOptions = {},
  ) {
    const key = JSON.stringify(options)
    let format = numbers.get(key)
    if (!format) {
      format = new Intl.NumberFormat(locale, options)
      numbers.set(key, format)
    }
    if (!english) return format.format(value)
    return format
      .formatToParts(value)
      .map((part) => (part.type === 'group' ? mark : part.value))
      .join('')
  }

  /**
   * English writes "€1 236.00" and "$28 450.00", but "58 420 Kč" as the design does (owner,
   * 2026-12-23), a form Intl does not have.
   */
  function currencyText(
    value: `${number}`,
    currency: Currency,
    options: Intl.NumberFormatOptions,
  ) {
    if (english && currency === 'CZK')
      return `${formatNumber(value, options)}\u00a0Kč`
    return formatNumber(value, {
      ...options,
      style: 'currency',
      currency,
      ...(english && { currencyDisplay: 'narrowSymbol' }),
    })
  }

  const dateFormat = (options: Intl.DateTimeFormatOptions) => {
    const format = new Intl.DateTimeFormat(locale, {
      ...options,
      timeZone: 'UTC',
    })
    return (date: Date) => format.format(date)
  }
  const date = dateFormat({
    day: 'numeric',
    month: english ? 'long' : 'numeric',
    year: 'numeric',
  })
  const weekdayLong = dateFormat({ weekday: 'long' })
  const weekdayShort = dateFormat({ weekday: 'short' })
  const dayMonth = dateFormat({ day: 'numeric', month: 'long' })
  const dayShort = dateFormat({ day: 'numeric', month: 'short' })
  const monthName = dateFormat({ month: 'long' })
  const monthShort = dateFormat({ month: 'short' })
  const monthYear = dateFormat({ month: 'long', year: 'numeric' })

  const formatDayMonth = (day: IsoDate) => dayMonth(parseIsoDate(day))

  return {
    /** What starts the decimals, for the keypad. */
    decimalMark: english ? '.' : ',',

    /** What stands between thousands: a space that never breaks a line, or a comma. */
    thousandsMark: mark,

    /** A number written without them gets its marks between thousands: "1234.5" → "1 234.5". */
    markThousands(text: string): string {
      const [whole] = /^[^.,]*/.exec(text)!
      return (
        whole.replace(/\d(?=(?:\d{3})+$)/g, `$&${mark}`) +
        text.slice(whole.length)
      )
    },

    /** Orders names by the language's alphabet. */
    compareNames: new Intl.Collator(locale).compare,

    /** A plain count: 1234 → "1 234". */
    formatCount: (count: number): string => formatNumber(count),

    /** Integer minor units in their currency: 123450, CZK → "1 234,50 Kč", "1 234.50 Kč". */
    formatMoney(
      minor: number | bigint,
      currency: Currency,
      { decimals = 'auto', signed = false }: MoneyOptions = {},
    ): string {
      if (typeof minor === 'number' && !Number.isSafeInteger(minor)) {
        throw new RangeError('Money must be an integer number of minor units.')
      }
      const value = BigInt(minor)
      const whole = value % 10n ** BigInt(MINOR_DIGITS) === 0n
      const digits =
        decimals === 'never' ||
        (decimals === 'auto' && currency === 'CZK' && whole)
          ? 0
          : MINOR_DIGITS
      // Intl formats decimal strings exactly (ECMA-402 "Intl.NumberFormat v3").
      return currencyText(minorToDecimal(value), currency, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        roundingMode: 'halfExpand',
        signDisplay: signed ? 'exceptZero' : 'auto',
      })
    },

    /** The currency's sign: Kč, €, and US$ or, in English, $. */
    currencySymbol: (currency: Currency): string =>
      ({ CZK: 'Kč', EUR: '€', USD: english ? '$' : 'US$' })[currency],

    /**
     * Minor units as a number without the currency, as a field shows it: 31250000 → "312 500",
     * 140050 → "1 400,50". Whole amounts drop ",00".
     */
    formatAmount(minor: number | bigint): string {
      const value = BigInt(minor)
      const digits = value % 10n ** BigInt(MINOR_DIGITS) === 0n ? 0 : 2
      return formatNumber(minorToDecimal(value), {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      })
    },

    /** A short amount for chart axes: 123456700 → "1,2 mil. Kč". Never for exact values. */
    formatCompact: (
      minor: number | bigint,
      currency: Currency,
      digits = 1,
    ): string =>
      currencyText(minorToDecimal(BigInt(minor)), currency, {
        notation: 'compact',
        maximumFractionDigits: digits,
      }),

    /** A share or change as a percentage: 0.031 → "3,1 %", or "+3,1 %" when signed. */
    formatPercent: (
      ratio: number,
      { signed = false, digits = 1 }: { signed?: boolean; digits?: 0 | 1 } = {},
    ): string =>
      formatNumber(ratio, {
        style: 'percent',
        maximumFractionDigits: digits,
        signDisplay: signed ? 'exceptZero' : 'auto',
      }),

    /** `2026-11-26` → "26. 11. 2026", "26 November 2026". */
    formatDate: (day: IsoDate): string => date(parseIsoDate(day)),

    /** `2026-11-26` → "Čtvrtek 26. listopadu", "Thursday 26 November", for screen subtitles. */
    formatDayLong(day: IsoDate): string {
      const at = parseIsoDate(day)
      return `${upperFirst(weekdayLong(at))} ${dayMonth(at)}`
    },

    /**
     * `2026-11-26` → "čt 26. listopadu", for day headings in lists; a day outside `today`'s year
     * ends with its own: "st 26. listopadu 2025".
     */
    formatDayShort(day: IsoDate, today: IsoDate): string {
      const at = parseIsoDate(day)
      const year = day.slice(0, 4)
      return `${weekdayShort(at)} ${dayMonth(at)}${
        year === today.slice(0, 4) ? '' : ` ${year}`
      }`
    },

    /** `2026-11-30` → "30. listopadu", for a day inside a sentence. */
    formatDayMonth,

    /** `2026-11-08` → "8. 11.", in English "8 Nov", for a chart's ends. */
    formatDayAxis: (day: IsoDate): string => dayShort(parseIsoDate(day)),

    /** The days from one to another: "8. listopadu – 7. prosince". */
    formatPeriod: (from: IsoDate, to: IsoDate): string =>
      `${formatDayMonth(from)} – ${formatDayMonth(to)}`,

    /** `2026-10` → "Říjen": a month's name on its own, capitalised, for labels. */
    formatMonthName: (month: string): string =>
      upperFirst(monthName(firstOf(month))),

    /** `2026-11` → "lis", for chart axes. */
    formatMonthShort: (month: string): string => monthShort(firstOf(month)),

    /** `2026-11` → "Listopad 2026", for chart tooltips. */
    formatMonthLong: (month: string): string =>
      upperFirst(monthYear(firstOf(month))),

    /** `2026-11-26` → "listopad 2026". */
    formatMonth: (day: IsoDate): string => monthYear(parseIsoDate(day)),
  }
}

export type Formats = ReturnType<typeof createFormats>

/** The same with dots for every amount and percentage. Signs, currencies, dates and counts stay. */
function hiding(formats: Formats): Formats {
  const dots = (text: string) => text.replace(/\d(?:.*\d)?/, DOTS)
  return {
    ...formats,
    formatMoney: (...args) => dots(formats.formatMoney(...args)),
    formatAmount: (...args) => dots(formats.formatAmount(...args)),
    // As a whole amount: "1.3m" with dots would still say that it is millions.
    formatCompact: (minor, currency) =>
      dots(formats.formatMoney(minor, currency, { decimals: 'never' })),
    formatPercent: (...args) => dots(formats.formatPercent(...args)),
  }
}

const made = new Map<PageVersion, Formats>()

/** The formatters of a page's version; made once each. */
export function formatsFor(page: PageVersion): Formats {
  let formats = made.get(page)
  if (!formats) {
    const { version, hidden } = partsOf(page)
    formats = hidden ? hiding(formatsFor(version)) : createFormats(version)
    made.set(page, formats)
  }
  return formats
}

/** `2026-11` → "11/26", for the axis of a chart longer than a year. The same in each language. */
export function formatMonthNumeric(month: string): string {
  return `${Number(month.slice(5))}/${month.slice(2, 4)}`
}

/** The time in Czech time, such as `08:30`, whatever the language; texts like it compare in order. */
export function timeInPrague(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Prague',
    hour: '2-digit',
    minute: '2-digit',
  }).format(now)
}

/** Today in Czech time (Europe/Prague) as an ISO day; whatever the language (ADR 0016). */
export function todayInPrague(now: Date = new Date()): IsoDate {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now) as IsoDate
}
