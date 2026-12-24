// Where the monthly budget's chart (docs/design/README.md, "Budget card") has its lines, in shares of
// the drawing: x from the month's start to its end, y from the top down.

export type Downhill = {
  /** The money left, from the full budget to today. */
  line: { x: number; y: number }[]
  /** Where nothing is left. Above the bottom only once something is over. */
  zero: number
  today: { x: number; y: number }
}

/** Room above the full budget, for the line's width and today's dot. */
const TOP = 0.035
const BOTTOM = 0.99
/** How far below the lowest point the drawing goes, once the line is below zero. */
const BELOW = 1.15

export function downhill(
  /** The full budget, then what was left after each day up to today. */
  leftByDay: number[],
  days: number,
): Downhill {
  // A few haléře shown in euros or dollars round to 0, which nothing can be a share of.
  const budget = leftByDay[0] || 1
  const lowest = Math.min(0, ...leftByDay.map((left) => left / budget)) * BELOW
  const y = (share: number) =>
    TOP + ((1 - share) / (1 - lowest)) * (BOTTOM - TOP)
  const line = leftByDay.map((left, day) => ({
    x: day / days,
    y: y(left / budget),
  }))
  return { line, zero: y(0), today: line.at(-1)! }
}

/**
 * Whether a figure in the top right corner, `width` wide and `height` high in shares of the drawing,
 * stays clear of the lines: the money left, its way to zero and the even pace.
 */
export function cornerIsFree(
  { line, zero }: Downhill,
  { width, height }: { width: number; height: number },
): boolean {
  // Lines only go down, so each is highest at the figure's left edge.
  const at = (points: Downhill['line']) => {
    const next = Math.max(
      1,
      points.findIndex((p) => p.x >= 1 - width),
    )
    const [a, b] = [points[next - 1], points[next]]
    const along = b.x > a.x ? (1 - width - a.x) / (b.x - a.x) : 0
    return a.y + (b.y - a.y) * Math.max(0, along)
  }
  const end = { x: 1, y: zero }
  return Math.min(at([...line, end]), at([line[0], end])) > height
}
