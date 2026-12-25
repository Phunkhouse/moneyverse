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

/** Cubic curves through points from left to right, without going past any of them (Steffen's slopes). */
export function smooth(points: Point[]): Curve[] {
  const widths = points.slice(1).map((p, i) => p.x - points[i].x)
  const steps = points.slice(1).map((p, i) => (p.y - points[i].y) / widths[i])
  /** How steep the line is at a point: level where it turns, or where a side is level. */
  const slopes = points.map((_, i) => {
    const before = steps[i - 1] ?? steps[i]
    const after = steps[i] ?? before
    if (!(before * after > 0)) return 0
    const w0 = widths[i - 1] ?? widths[i]
    const w1 = widths[i] ?? w0
    return (
      Math.sign(after) *
      Math.min(
        2 * Math.abs(before),
        2 * Math.abs(after),
        // The nearer neighbour counts more.
        Math.abs(before * w1 + after * w0) / (w0 + w1),
      )
    )
  })
  return points.slice(1).map((to, i) => {
    const from = points[i]
    const third = widths[i] / 3
    return {
      from,
      c1: { x: from.x + third, y: from.y + slopes[i] * third },
      c2: { x: to.x - third, y: to.y - slopes[i + 1] * third },
      to,
    }
  })
}
