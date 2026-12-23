// The app's languages (R-25, ADR 0016). Framework-free: the ledger, the proxy and the browser use it.

export const LANGUAGES = ['en', 'cs'] as const
export type Language = (typeof LANGUAGES)[number]

/** For everyone who has not chosen one. Czech until MON-63, English from then on. */
export const DEFAULT_LANGUAGE: Language = 'cs'

/** Keeps the language on a device, for signed-out and offline pages. It holds nothing else. */
export const LANGUAGE_COOKIE = 'mv-lang'

/** How the service worker names the language it stores the offline page in (public/sw.js). */
export const LANGUAGE_HEADER = 'x-mv-lang'

/**
 * How a page names its language. British for English: from a plain "en" Subfloor's date field takes
 * American dates (12/23/2026) and weeks that start on Sunday.
 */
export const PAGE_LANG: Record<Language, string> = { en: 'en-GB', cs: 'cs' }

export function isLanguage(value: unknown): value is Language {
  return LANGUAGES.includes(value as Language)
}

/** The address as people see it: prepared pages are asked for with the language (src/proxy.ts). */
export function withoutLanguage(pathname: string): string {
  const [, first] = pathname.split('/')
  return isLanguage(first) ? pathname.slice(first.length + 1) || '/' : pathname
}

/**
 * The language to show: what the device remembers, or else what it is set to. With English as the
 * default, a device set to Czech or Slovak gets Czech; until then everyone does.
 */
export function languageFor(
  remembered: string | undefined,
  acceptLanguage: string | null,
  fallback: Language = DEFAULT_LANGUAGE,
): Language {
  if (isLanguage(remembered)) return remembered
  return /^\s*(cs|sk)\b/i.test(acceptLanguage ?? '') ? 'cs' : fallback
}
