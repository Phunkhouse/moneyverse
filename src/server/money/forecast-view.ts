// What Plán shows of a forecast (R-36): the report's amounts in the currency of totals, and how far
// the round is from its cost.
import type { ForecastReport, ForecastState, Round } from './forecasts.ts'
import type { Day } from './types.ts'

export type ShownForecast = {
  round: Round
  state: ForecastState
  day: number
  days: number
  finished: boolean
  cost: number
  spent: number
  /** 0 at the start, then what was spent by the end of each day so far. */
  spentByDay: number[]
  /** A month. */
  pace: number
  /** A month. */
  breakEven: number
  /** What the round is heading for. */
  likely: { mid: number; low: number; high: number } | null
  /** The card's large figure, as the state reads it: saved, lost, spent or the likely total. */
  figure: number
  /** How the round may end against the cost, below zero for a loss. */
  ends: { worst: number; best: number } | null
  forecastFrom: Day
  estimated: boolean
  missingRate: boolean
}

export function showForecast(
  report: ForecastReport,
  /** CZK in the currency of totals. */
  show: (czkMinor: number) => number,
): ShownForecast {
  const { round, state, day, days, finished, forecastFrom } = report
  const cost = show(report.costCzk)
  const spent = show(report.spentCzk)
  const likely = report.likely && {
    mid: show(report.likely.czk),
    low: show(report.likely.lowCzk),
    high: show(report.likely.highCzk),
  }
  /** Rounding to 50 Kč can carry an amount over a cost that the exact one stays under. */
  const atLeastZero = (minor: number) => Math.max(0, minor)
  const figure = {
    too_early: () => spent,
    on_track: () => atLeastZero(cost - likely!.mid),
    too_close: () => likely!.mid,
    not_working_out: () => atLeastZero(likely!.mid - cost),
    paid_off: () => cost - spent,
    not_paid_off: () => spent - cost,
  }[state]()
  return {
    round,
    state,
    day,
    days,
    finished,
    cost,
    spent,
    spentByDay: report.spentByDay.map(show),
    pace: show(report.paceCzk),
    breakEven: show(report.breakEvenCzk),
    likely,
    figure,
    ends: likely && { worst: cost - likely.high, best: cost - likely.low },
    forecastFrom,
    estimated: report.estimated,
    missingRate: report.missingRate,
  }
}

/** How many more purchases as large as the average one so far fit under the cost. */
export function moreLikeThese(
  { cost, spent }: Pick<ShownForecast, 'cost' | 'spent'>,
  count: number,
): number | null {
  if (count === 0 || spent <= 0) return null
  return Math.max(0, Math.floor(((cost - spent) * count) / spent))
}
