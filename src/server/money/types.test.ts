import { describe, expect, it } from 'vitest'
import { ACCOUNT_COLORS, ICONS } from './types.ts'

describe('the icons and colours to choose from (R-26, R-27)', () => {
  it('has each only once', () => {
    expect(new Set(ICONS).size).toBe(ICONS.length)
    expect(new Set(ACCOUNT_COLORS).size).toBe(ACCOUNT_COLORS.length)
  })

  // Accounts, categories and exported files hold these names.
  it('keeps every one people could choose before', () => {
    expect(ICONS).toEqual(
      expect.arrayContaining(
        'tag cart cup bag home bolt train globe ticket heart repeat shield cash wallet piggy card trend pie coin umbrella contract euro'.split(
          ' ',
        ),
      ),
    )
    expect(ACCOUNT_COLORS).toEqual(
      expect.arrayContaining(
        'terra sage ochre plum slate clay stone'.split(' '),
      ),
    )
  })
})
