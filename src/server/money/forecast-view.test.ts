import { describe, expect, it } from 'vitest'
import { moreLikeThese, showForecast } from './forecast-view.ts'
import type { ForecastReport, ForecastState } from './forecasts.ts'

const report = (
  state: ForecastState,
  spentCzk: number,
  likely: ForecastReport['likely'] = null,
): ForecastReport => ({
  round: { from: '2026-02-01', to: '2027-01-31' },
  state,
  day: 2,
  days: 365,
  finished: false,
  costCzk: 365_000,
  spentCzk,
  spentByDay: [0, 0, spentCzk],
  paceCzk: 20_000,
  breakEvenCzk: 30_400,
  likely,
  forecastFrom: '2026-03-03',
  estimated: false,
  missingRate: false,
})
const same = (czk: number) => czk

describe('showForecast', () => {
  it('has the figure each state reads', () => {
    const range = { czk: 300_000, lowCzk: 250_000, highCzk: 340_000 }
    const figure = (...args: Parameters<typeof report>) =>
      showForecast(report(...args), same).figure
    expect(figure('too_early', 40_000)).toBe(40_000)
    expect(figure('on_track', 100_000, range)).toBe(65_000)
    expect(figure('too_close', 100_000, range)).toBe(300_000)
    expect(figure('not_working_out', 100_000, { ...range, czk: 400_000 })).toBe(
      35_000,
    )
    expect(figure('paid_off', 320_050)).toBe(44_950)
    expect(figure('not_paid_off', 400_010)).toBe(35_010)
  })

  it('never saves less than nothing when rounding crosses the cost', () => {
    const shown = showForecast(
      {
        ...report('on_track', 0, {
          czk: 365_000,
          lowCzk: 360_000,
          highCzk: 365_000,
        }),
        costCzk: 364_000,
      },
      same,
    )
    expect(shown.figure).toBe(0)
  })

  it('says how the round may end against the cost', () => {
    expect(
      showForecast(
        report('too_close', 0, { czk: 1, lowCzk: 300_000, highCzk: 400_000 }),
        same,
      ).ends,
    ).toEqual({ worst: -35_000, best: 65_000 })
    expect(showForecast(report('too_early', 0), same).ends).toBeNull()
  })

  it('converts every amount alike', () => {
    const shown = showForecast(
      report('on_track', 100_000, {
        czk: 300_000,
        lowCzk: 250_000,
        highCzk: 340_000,
      }),
      (czk) => czk / 25,
    )
    expect(shown).toMatchObject({
      cost: 14_600,
      spent: 4_000,
      spentByDay: [0, 0, 4_000],
      pace: 800,
      breakEven: 1_216,
      likely: { mid: 12_000, low: 10_000, high: 13_600 },
      figure: 2_600,
    })
  })
})

describe('moreLikeThese', () => {
  it('counts whole purchases of the average size', () => {
    expect(moreLikeThese({ cost: 1_000, spent: 300 }, 3)).toBe(7)
    expect(moreLikeThese({ cost: 1_000, spent: 300 }, 2)).toBe(4)
    expect(moreLikeThese({ cost: 1_000, spent: 990 }, 1)).toBe(0)
    expect(moreLikeThese({ cost: 1_000, spent: 1_200 }, 1)).toBe(0)
  })

  it('has nothing to go by without a purchase', () => {
    expect(moreLikeThese({ cost: 1_000, spent: 0 }, 0)).toBeNull()
    expect(moreLikeThese({ cost: 1_000, spent: 0 }, 2)).toBeNull()
  })
})
