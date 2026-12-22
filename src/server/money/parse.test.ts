import { describe, expect, it } from 'vitest'
import { parseAmount } from './parse.ts'

describe('parseAmount', () => {
  it.each([
    ['1 234,50', 123_450],
    ['1 234,5', 123_450],
    ['1234.05', 123_405],
    ['-9 500', -950_000],
    ['−9 500', -950_000],
    ['+12', 1_200],
    ['0,01', 1],
    ['  42  ', 4_200],
    ['-0', 0],
  ])('reads %j as %i minor units', (text, minor) => {
    expect(parseAmount(text)).toBe(minor)
  })

  // What the amount field (Subfloor's NumberField, locale cs) sends: a form sends its text as shown,
  // with a non-breaking or narrow non-breaking space between thousands and a real minus sign; the
  // quick add and month values sheets send its number as plain text (String(1234.5)).
  it.each([
    ['1\u00a0234,5', 123_450],
    ['1\u202f234,5', 123_450],
    ['\u22121\u00a0234,56', -123_456],
    ['999\u00a0999\u00a0999\u00a0999,99', 99_999_999_999_999],
    ['1234.5', 123_450],
    ['0.01', 1],
    ['-50', -5_000],
  ])("reads the field's %j as %i minor units", (text, minor) => {
    expect(parseAmount(text)).toBe(minor)
  })

  // The field rounds to two decimals when it is left; text sent before that (or crafted) with more
  // is refused, never rounded here, so a saved amount is always the one shown.
  it.each([
    '1234.567',
    '0,005',
    '1\u00a0234,567',
    '12%',
    '1,000.5',
    '8 kg',
    'NaN',
    '1e-7',
  ])('refuses %j rather than rounding or guessing', (text) =>
    expect(() => parseAmount(text)).toThrow(),
  )

  // English writes "1,234.50"; a comma before anything but three digits still starts the decimals.
  it.each([
    ['1,234', 123_400],
    ['1,234.50', 123_450],
    ['-12,345,678.9', -1_234_567_890],
    ['1234,567', 123_456_700],
    ['1,50', 150],
    ['1,5', 150],
    ['1 234.50', 123_450],
    ['1234.5', 123_450],
  ])('reads %j typed in English as %i minor units', (text, minor) => {
    expect(parseAmount(text, 'en')).toBe(minor)
  })

  it.each(['1,2345', '1.234,567', '1,23,4', '1.234', ',5', '1,'])(
    'refuses %j typed in English',
    (text) => expect(() => parseAmount(text, 'en')).toThrow(),
  )

  it('treats empty input as no amount', () => {
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('   ')).toBeNull()
    expect(parseAmount(undefined)).toBeNull()
  })

  // A comma is the decimal mark, so "1,234" is three decimals, not a thousands separator.
  it.each(['1,234', '12,345', 'abc', '1,2,3', '--5', '1e3', ',5', '1.'])(
    'refuses %j',
    (text) => expect(() => parseAmount(text)).toThrow(),
  )
})
