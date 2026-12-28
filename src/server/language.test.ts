import { describe, expect, it } from 'vitest'
import {
  isPageVersion,
  languageOf,
  pageVersion,
  partsOf,
  versionFor,
  versionOn,
  VERSIONS,
  withoutLanguage,
} from './language.ts'

describe('the language of a page (ADR 0016)', () => {
  it('is the one the device remembers, whatever the device is set to', () => {
    expect(versionOn('en', 'cs-CZ,cs;q=0.9')).toBe('en')
    expect(versionOn('cs', 'en-GB')).toBe('cs')
    expect(versionOn('en-comma', 'cs')).toBe('en-comma')
  })

  it('follows a Czech or Slovak device, and is English on any other', () => {
    expect(versionOn(undefined, 'cs-CZ,cs;q=0.9,en;q=0.8')).toBe('cs')
    expect(versionOn(undefined, 'sk')).toBe('cs')
    expect(versionOn(undefined, 'de-DE,cs;q=0.5')).toBe('en')
    expect(versionOn(undefined, null)).toBe('en')
  })

  it('does not take an unknown remembered value', () => {
    expect(versionOn('de', 'cs')).toBe('cs')
    expect(versionOn('/../x', null)).toBe('en')
  })
})

describe('the version for a choice (MON-112)', () => {
  it.each([
    [null, null, 'en'],
    [null, 'comma', 'en-comma'],
    ['en', 'comma', 'en-comma'],
    ['en', 'space', 'en'],
    // Kept for when they return to English: the Czech comma starts the decimals.
    ['cs', 'comma', 'cs'],
  ] as const)('for %s and %s is %s', (language, format, version) => {
    expect(versionFor(language, format)).toBe(version)
    expect(languageOf(version)).toBe(language ?? 'en')
  })
})

describe('withoutLanguage', () => {
  it.each([
    ['/cs/accounts/abc', '/accounts/abc'],
    ['/en', '/'],
    ['/en-comma/plan', '/plan'],
    ['/accounts', '/accounts'],
    ['/', '/'],
    ['/csx/accounts', '/csx/accounts'],
  ])('turns %s into %s', (path, shown) =>
    expect(withoutLanguage(path)).toBe(shown),
  )
})

describe('a page with numbers hidden (MON-145)', () => {
  it.each(VERSIONS)('is %s with a mark, and back', (version) => {
    const page = pageVersion(version, true)
    expect(isPageVersion(page)).toBe(true)
    expect(partsOf(page)).toEqual({ version, hidden: true })
    expect(partsOf(pageVersion(version, false))).toEqual({
      version,
      hidden: false,
    })
    expect(withoutLanguage(`/${page}/accounts`)).toBe('/accounts')
  })
})
