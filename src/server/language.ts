// The app's languages (R-25, ADR 0016). Framework-free: the ledger, the proxy and the browser use it.

export const LANGUAGES = ['en', 'cs'] as const
export type Language = (typeof LANGUAGES)[number]

/** For everyone who has not chosen one. */
export const DEFAULT_LANGUAGE: Language = 'en'

/** What English writes between thousands: "121 060" or "121,060" (MON-112). Czech has its space. */
export const NUMBER_FORMATS = ['space', 'comma'] as const
export type NumberFormat = (typeof NUMBER_FORMATS)[number]

export function isNumberFormat(value: unknown): value is NumberFormat {
  return NUMBER_FORMATS.includes(value as NumberFormat)
}

/**
 * Every version pages are prepared in: a language and, in English, how it writes numbers. The
 * route, the device and the offline page all name one of these.
 */
export const VERSIONS = ['en', 'en-comma', 'cs'] as const
export type Version = (typeof VERSIONS)[number]

export function isVersion(value: unknown): value is Version {
  return VERSIONS.includes(value as Version)
}

/**
 * What a page is made in: a version, or the same with every amount and percentage as dots, for
 * showing the app to someone (MON-145). A part of the route, as versions are.
 */
export type PageVersion = Version | `${Version}-hidden`

export const PAGE_VERSIONS: readonly PageVersion[] = VERSIONS.flatMap(
  (version) => [version, `${version}-hidden` as const],
)

export function isPageVersion(value: unknown): value is PageVersion {
  return PAGE_VERSIONS.includes(value as PageVersion)
}

export const pageVersion = (version: Version, hidden: boolean): PageVersion =>
  hidden ? `${version}-hidden` : version

export function partsOf(page: PageVersion): {
  version: Version
  hidden: boolean
} {
  const version = page.replace(/-hidden$/, '') as Version
  return { version, hidden: version !== page }
}

/** Set on a device that hides numbers, to `HIDDEN`. Scripts can read it, for the offline page. */
export const HIDE_COOKIE = 'mv-hide'
export const HIDDEN = '1'

export const languageOf = (version: Version): Language =>
  version === 'cs' ? 'cs' : 'en'

/** The version for what the user chose; null is not chosen yet. */
export function versionFor(
  language: Language | null,
  numberFormat: NumberFormat | null,
): Version {
  const chosen = language ?? DEFAULT_LANGUAGE
  return chosen === 'en' && numberFormat === 'comma' ? 'en-comma' : chosen
}

/** Keeps the version on a device, for signed-out and offline pages. It holds nothing else. */
export const LANGUAGE_COOKIE = 'mv-lang'

/** How the service worker names the version it stores the offline page in (public/sw.js). */
export const LANGUAGE_HEADER = 'x-mv-lang'

/**
 * How a page names its language. British for English: from a plain "en" Subfloor's date field takes
 * American dates (12/23/2026) and weeks that start on Sunday.
 */
export const PAGE_LANG: Record<Language, string> = { en: 'en-GB', cs: 'cs' }

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.includes(value as Language)
}

/** The address as people see it: prepared pages are asked for with the version (src/proxy.ts). */
export function withoutLanguage(pathname: string): string {
  const [, first] = pathname.split('/')
  return isPageVersion(first)
    ? pathname.slice(first.length + 1) || '/'
    : pathname
}

/**
 * The version to show: what the device remembers, or else what it is set to. A device set to Czech
 * or Slovak gets Czech, any other English.
 */
export function versionOn(
  remembered: string | undefined,
  acceptLanguage: string | null,
): Version {
  if (isVersion(remembered)) return remembered
  return /^\s*(cs|sk)\b/i.test(acceptLanguage ?? '') ? 'cs' : DEFAULT_LANGUAGE
}
