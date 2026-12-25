import { describe, expect, it } from 'vitest'
import { bestMatch, findDescriptions, markMatches } from './entry-search.ts'

const all = ['Oběd s Albertem', 'Albert', 'Káva s Janou', 'Alza'].map(
  (what) => ({ what }),
)
const found = (query: string) =>
  findDescriptions(all, query).map((one) => one.what)

describe('searching past descriptions (MON-113)', () => {
  it('puts those that start with the text first, whatever its case and accents', () => {
    expect(found('al')).toEqual(['Albert', 'Alza', 'Oběd s Albertem'])
    expect(found(' KAVA ')).toEqual(['Káva s Janou'])
    expect(found('kává')).toEqual(['Káva s Janou'])
  })

  it('finds words apart, and nothing for others or special characters', () => {
    expect(found('janou kava')).toEqual(['Káva s Janou'])
    expect(found('xyz')).toEqual([])
    expect(found('(')).toEqual([])
  })

  it('takes a match at the start before one inside, a description before a category', () => {
    const inside = [{ what: 'Oběd s Albertem' }]
    const start = [{ what: 'Albert' }]
    expect(bestMatch(start, [{ name: 'Alkohol' }], 'al')).toBe('description')
    expect(bestMatch(inside, [{ name: 'Alkohol' }], 'al')).toBe('category')
    expect(bestMatch(inside, [{ name: 'Detail' }], 'al')).toBe('description')
    expect(bestMatch([], [{ name: 'Detail' }], 'al')).toBe('category')
    expect(bestMatch([], [], 'al')).toBeNull()
  })

  it('marks the letters as they are written', () => {
    const marked = (text: string, query: string) =>
      markMatches(text, query)
        .map((part) => (part.match ? `[${part.text}]` : part.text))
        .join('')
    expect(marked('Káva s Janou', 'kava')).toBe('[Káva] s Janou')
    expect(marked('Ka\u0301va', 'av')).toBe('K[áv]a')
    expect(marked('Káva s Janou', 'jan ka')).toBe('[Ká]va s [Jan]ou')
    expect(marked('Káva', 'x')).toBe('Káva')
    expect(marked('Oslava 🎂 dort', 'dor')).toBe('Oslava 🎂 [dor]t')
  })
})
