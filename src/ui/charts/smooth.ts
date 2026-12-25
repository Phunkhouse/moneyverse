// The balance by day as a smooth line (MON-110): through each day's balance, and between two days
// never above or below both of them.

/** A place in the drawing, in shares of its width and height, y from the top down. */
export type Point = { x: number; y: number }
/** The curve from the point before to `to`. */
export type Curve = { from: Point; c1: Point; c2: Point; to: Point }

const TOP = 0.11
const BOTTOM = 0.86
/** The least the height covers, as a share of the balance: a small purchase is not a crash. */
const LEAST_SPAN = 0.08

/** Where each day stands. `days` is how many fit; fewer balances end at the right, today. */
export function dayPoints(balances: number[], days: number): Point[] {
  const min = Math.min(...balances)
  const max = Math.max(...balances)
  const span = Math.max(max - min, Math.abs(balances.at(-1)!) * LEAST_SPAN) || 1
  const top = (min + max) / 2 + span / 2
  return balances.map((balance, i) => ({
    x: (days - balances.length + i) / (days - 1),
    y: TOP + ((top - balance) / span) * (BOTTOM - TOP),
  }))
}

/** Cubic curves through evenly spaced points, without going past any of them (Steffen's slopes). */
export function smooth(points: Point[]): Curve[] {
  const steps = points.slice(1).map((p, i) => p.y - points[i].y)
  /** How much the line rises around a point: level where it turns, or where a side is level. */
  const slopes = points.map((_, i) => {
    const before = steps[i - 1] ?? steps[i]
    const after = steps[i] ?? before
    return before * after <= 0
      ? 0
      : Math.sign(after) *
          Math.min(
            2 * Math.abs(before),
            2 * Math.abs(after),
            Math.abs(before + after) / 2,
          )
  })
  return points.slice(1).map((to, i) => {
    const from = points[i]
    const third = (to.x - from.x) / 3
    return {
      from,
      c1: { x: from.x + third, y: from.y + slopes[i] / 3 },
      c2: { x: to.x - third, y: to.y - slopes[i + 1] / 3 },
      to,
    }
  })
}
