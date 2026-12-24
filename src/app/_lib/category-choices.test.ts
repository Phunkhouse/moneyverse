import { describe, expect, it } from 'vitest'
import {
  findCategories,
  fullNameOf,
  groupCategories,
  hasCategory,
  shortNames,
} from './category-choices.ts'

const one = (id: string, name: string, parentId: string | null = null) => ({
  id,
  name,
  parentId,
})
const coffee = one('coffee', 'Káva', 'food')
const food = one('food', 'Jídlo')
const gifts = one('gifts', 'Dárky')
const foodRest = one('food-rest', 'Ostatní', 'food')
const carRest = one('car-rest', 'ostatní', 'car')
const car = one('car', 'Auto')
const all = [coffee, gifts, carRest, food, foodRest, car]

describe('choosing a category (ADR 0014)', () => {
  it('shows short names, and full ones only for two that look the same', () => {
    expect([...shortNames(all, [coffee, food, foodRest]).values()]).toEqual([
      'Káva',
      'Jídlo',
      'Ostatní',
    ])
    expect([...shortNames(all, [coffee, foodRest, carRest]).values()]).toEqual([
      'Káva',
      'Jídlo · Ostatní',
      'Auto · ostatní',
    ])
  })

  it('groups subcategories after their main one, the most used group first', () => {
    const { groups, single } = groupCategories(all)
    expect(groups.map((g) => g.items.map((c) => c.id))).toEqual([
      ['food', 'coffee', 'food-rest'],
      ['car', 'car-rest'],
    ])
    expect(single).toEqual([gifts])
  })

  it('takes data stored on the device before subcategories', () => {
    const old = { id: 'old', name: 'Starší' } as ReturnType<typeof one>
    expect(fullNameOf([old], old)).toBe('Starší')
    expect(groupCategories([old])).toEqual({ groups: [], single: [old] })
  })
})

describe('searching for a category (MON-102)', () => {
  const ids = (query: string) => findCategories(all, query).map((c) => c.id)

  it('ignores case, spaces around and accents, typed or not', () => {
    expect(ids(' KAVA ')).toEqual(['coffee'])
    expect(ids('káva')).toEqual(['coffee'])
    expect(ids('dárky')).toEqual(['gifts'])
    expect(ids('dárký')).toEqual(['gifts'])
  })

  it('puts names that start with the text first, then the rest of the main category', () => {
    expect(ids('jid')).toEqual(['food', 'coffee', 'food-rest'])
    // In "Dárky" and "Káva" the letter is inside.
    expect(ids('a')).toEqual([
      'car',
      'coffee',
      'gifts',
      'car-rest',
      'food-rest',
    ])
    expect(ids('auto ost')).toEqual(['car-rest'])
  })

  it('finds nothing for an unknown name, also with special characters', () => {
    expect(ids('xyz')).toEqual([])
    expect(ids('(')).toEqual([])
  })

  it('knows a name that is there already', () => {
    expect(hasCategory(all, 'kava')).toBe(true)
    expect(hasCategory(all, 'káv')).toBe(false)
  })
})
