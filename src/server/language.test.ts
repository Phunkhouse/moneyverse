import { describe, expect, it } from 'vitest'
import { languageFor, withoutLanguage } from './language.ts'

describe('the language of a page (ADR 0016)', () => {
  it('is the one the device remembers, whatever the device is set to', () => {
    expect(languageFor('en', 'cs-CZ,cs;q=0.9', 'en')).toBe('en')
    expect(languageFor('cs', 'en-GB', 'en')).toBe('cs')
  })

  it('follows a Czech or Slovak device, and is English on any other', () => {
    expect(languageFor(undefined, 'cs-CZ,cs;q=0.9,en;q=0.8', 'en')).toBe('cs')
    expect(languageFor(undefined, 'sk', 'en')).toBe('cs')
    expect(languageFor(undefined, 'de-DE,cs;q=0.5', 'en')).toBe('en')
    expect(languageFor(undefined, null, 'en')).toBe('en')
  })

  it('does not take an unknown remembered value', () => {
    expect(languageFor('de', 'cs', 'en')).toBe('cs')
    expect(languageFor('/../x', null, 'en')).toBe('en')
  })

  it('stays Czech for everyone while Czech is the default', () => {
    expect(languageFor(undefined, 'en-GB')).toBe('cs')
  })
})

describe('withoutLanguage', () => {
  it.each([
    ['/cs/ucty/abc', '/ucty/abc'],
    ['/en', '/'],
    ['/ucty', '/ucty'],
    ['/', '/'],
    ['/csx/ucty', '/csx/ucty'],
  ])('turns %s into %s', (path, shown) =>
    expect(withoutLanguage(path)).toBe(shown),
  )
})
