import { describe, expect, it } from 'vitest'
import {
  applyCalculationKey,
  isCalculation,
  MAX_MINOR,
  minorToAmount,
  resultOf,
  showCalculation,
} from './calculation.ts'

const type = (keys: string) => [...keys].reduce(applyCalculationKey, '')

describe('applyCalculationKey', () => {
  it('types numbers as the keypad does, each with its own decimals', () => {
    expect(type('600-200,505+0,,7')).toBe('600-200,50+0,7')
    expect(type('12.5*007')).toBe('12,5*7')
    expect(type(`1+${'9'.repeat(12)}`)).toBe(`1+${'9'.repeat(9)}`)
  })

  it('keeps one sign between numbers, and none before the first', () => {
    expect(type('-600')).toBe('600')
    expect(type('600-+*200')).toBe('600*200')
    expect(type('600,-200')).toBe('600-200')
  })

  it('takes back digits and signs', () => {
    expect(type('600-20⌫⌫')).toBe('600-')
    expect(type('600-20⌫⌫⌫')).toBe('600')
    expect(type('6⌫⌫')).toBe('')
  })

  it('stops at twenty numbers', () => {
    const full = type('1+'.repeat(19) + '1')
    expect(resultOf(full)).toBe(20_00)
    expect(applyCalculationKey(full, '+')).toBe(full)
    expect(applyCalculationKey('5-', '+')).toBe('5+')
  })
})

describe('resultOf', () => {
  it.each([
    ['', 0],
    ['600', 600_00],
    ['600-200-100', 300_00],
    ['600-', 600_00],
    ['600*', 600_00],
    ['600-200*2', 200_00],
    ['100+50/4-1,5', 111_00],
    ['100-600', -500_00],
    ['5-5', 0],
    // Exact where floats are not.
    ['0,1+0,2', 30],
    ['1,1*3', 3_30],
    ['10/3*3', 10_00],
    // Rounded once, halves away from zero.
    ['600/7', 85_71],
    ['0,01/2', 1],
    ['0-0,01/2', -1],
    ['0,01/3', 0],
    ['0-0,01/3', 0],
  ])('%s', (text, minor) => {
    expect(resultOf(text)).toBe(minor)
  })

  it('has no result when it divides by zero', () => {
    expect(resultOf('600/0')).toBeNull()
    expect(resultOf('600/0,00+5')).toBeNull()
    expect(resultOf('600/')).toBe(600_00)
  })

  it('is too large to save, not wrong, with the largest numbers', () => {
    expect(resultOf('999999999,99')).toBe(MAX_MINOR)
    expect(resultOf(Array(20).fill('999999999').join('*'))).toBeGreaterThan(
      MAX_MINOR,
    )
  })
})

it('writes a result as keypad text and a calculation as it reads', () => {
  expect([300_00, 85_71, 5, -12_50].map(minorToAmount)).toEqual([
    '300',
    '85,71',
    '0,05',
    '12,50',
  ])
  const show = (text: string) => showCalculation(text, (n) => `<${n}>`)
  expect(show('600-200,5*2/')).toBe('<600> − <200,5> × <2> ÷')
  expect(isCalculation('600-')).toBe(true)
  expect(isCalculation('600,5')).toBe(false)
})
