import { describe, expect, it } from 'vitest'
import { languageFor, withoutLanguage } from './language.ts'

describe('the language of a page (ADR 0016)', () => {
  it('is the one the device remembers, whatever the device is set to', () => {
    expect(languageFor('en', 'cs-CZ,cs;q=0.9')).toBe('en')
    expect(languageFor('cs', 'en-GB')).toBe('cs')
  })

  it('follows a Czech or Slovak device, and is English on any other', () => {
    expect(languageFor(undefined, 'cs-CZ,cs;q=0.9,en;q=0.8')).toBe('cs')
    expect(languageFor(undefined, 'sk')).toBe('cs')
    expect(languageFor(undefined, 'de-DE,cs;q=0.5')).toBe('en')
    expect(languageFor(undefined, null)).toBe('en')
  })

  it('does not take an unknown remembered value', () => {
    expect(languageFor('de', 'cs')).toBe('cs')
    expect(languageFor('/../x', null)).toBe('en')
  })
})

describe('withoutLanguage', () => {
  it.each([
    ['/cs/accounts/abc', '/accounts/abc'],
    ['/en', '/'],
    ['/accounts', '/accounts'],
    ['/', '/'],
    ['/csx/accounts', '/csx/accounts'],
  ])('turns %s into %s', (path, shown) =>
    expect(withoutLanguage(path)).toBe(shown),
  )
})
