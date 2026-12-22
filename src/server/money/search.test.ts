import { describe, expect, it } from 'vitest'
import { SEARCH_MAX_LENGTH, searchFor, tidyQuery } from './search.ts'

const finds = (query: string, ...texts: (string | null)[]) =>
  searchFor(query)(texts)

describe('search', () => {
  it('ignores case, and accents that are not typed', () => {
    expect(finds('kava', 'Káva s Janou')).toBe(true)
    expect(finds('KÁVA', 'káva')).toBe(true)
    expect(finds('ridic', 'Řidičák')).toBe(true)
    expect(finds('řidic', 'Řidičák')).toBe(true)
  })

  it('takes a typed accent seriously, so coffee is not every café', () => {
    expect(finds('kava', 'Restaurace a kavárny')).toBe(true)
    expect(finds('káva', 'Restaurace a kavárny')).toBe(false)
    expect(finds('káva', 'Káva')).toBe(true)
  })

  it('reads accents written either way in Unicode', () => {
    expect(finds('ka\u0301va', 'K\u00e1va')).toBe(true)
    expect(finds('k\u00e1va', 'Ka\u0301va')).toBe(true)
  })

  it('finds a part of a word, in any of the texts', () => {
    expect(finds('účten', 'Pračka', 'Domácnost', 'Účtenka v šuplíku')).toBe(
      true,
    )
    expect(finds('čaj', 'Káva', null, null)).toBe(false)
  })

  it('needs every word, in any order and any text', () => {
    expect(finds('restaurace  oběd', 'Oběd', 'Restaurace')).toBe(true)
    expect(finds('restaurace večeře', 'Oběd', 'Restaurace')).toBe(false)
  })

  it('does not join the end of one text with the start of the next', () => {
    expect(finds('edre', 'Oběd', 'Restaurace')).toBe(false)
  })

  it('takes special characters as they are', () => {
    expect(finds('.*', 'Káva')).toBe(false)
    expect(finds('50%', 'Sleva 50%')).toBe(true)
    for (const sign of '\\^$.*+?()[]{}|/-&#')
      expect(finds(sign, `a${sign}b`)).toBe(true)
  })

  it('tidies the query: spaces, case and length', () => {
    expect(tidyQuery('  \t ')).toBe('')
    expect(tidyQuery(' Káva   s Janou ')).toBe('káva s janou')
    expect(tidyQuery('á'.repeat(5000))).toHaveLength(SEARCH_MAX_LENGTH)
  })

  it('finds everything without a word', () => {
    expect(finds('', 'Káva')).toBe(true)
  })
})
