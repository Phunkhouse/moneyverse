// What a forecast's chart (R-36) draws and says for each day.

type Drawn = {
  days: number
  /** 0 at the start, then what was spent by the end of each day so far. */
  spentByDay: number[]
  cost: number
  likely: { mid: number; low: number; high: number } | null
}

/** Room above the highest line, for the cost's label. */
const HEADROOM = 1.16

export const topOf = ({ spentByDay, cost, likely }: Drawn) =>
  Math.max(cost, spentByDay.at(-1)!, likely?.high ?? 0, 1) * HEADROOM

/**
 * The days the curve goes through: about 18 in a whole round, so that single purchases do not make
 * steps of it, and always the first day and the last one so far.
 */
export function curveDays(days: number, day: number): number[] {
  const step = Math.max(1, Math.round(days / 18))
  const through = [0]
  // A last step shorter than half would bend the curve's end.
  for (let at = step; at < day - step / 2; at += step) through.push(at)
  return day === 0 ? through : [...through, day]
}

/** Exactly what was spent by the end of a day, or the range it is likely to be in; null when unknown. */
export function valueOn(
  { days, spentByDay, likely }: Drawn,
  at: number,
): { spent: number } | { low: number; high: number } | null {
  const day = spentByDay.length - 1
  if (at <= day) return { spent: spentByDay[at] }
  if (!likely) return null
  const spent = spentByDay[day]
  const along = (end: number) =>
    Math.round(spent + ((end - spent) * (at - day)) / (days - day))
  return { low: along(likely.low), high: along(likely.high) }
}

/**
 * Where the cost's label starts over its line, as a share of the width, or null when something would
 * pass behind it: it starts at the left, or after today's line when that is in the way.
 */
export function costLabelStart(
  drawn: Drawn,
  {
    share,
    gap,
    today,
  }: {
    /** The label's width. */
    share: number
    gap: number
    /** Whether today's line is drawn. */
    today: boolean
  },
): number | null {
  const { days, spentByDay, cost } = drawn
  const now = (spentByDay.length - 1) / days
  const start = today && now < share + gap ? now + gap : 0
  const end = start + share
  if (end > 1) return null
  // Spending and the range only rise, so they are highest where the label ends.
  const value = valueOn(drawn, Math.min(days, Math.ceil((end + gap) * days)))
  const highest =
    value === null ? 0 : 'spent' in value ? value.spent : value.high
  return highest < cost ? start : null
}
