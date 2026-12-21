// Pure helpers for the SVG charts (ADR 0002: own charts).

/** About `count` round tick values covering [min, max], always including both ends. */
/** The smallest range an axis spans, in minor units (100 Kč), so flat or empty charts stay readable. */
const MIN_SPAN = 10_000

export function niceTicks(min: number, max: number, count = 4): number[] {
  if (max - min < MIN_SPAN) {
    const middle = (min + max) / 2
    const keepPositive = min >= 0
    min = middle - MIN_SPAN / 2
    max = middle + MIN_SPAN / 2
    // A chart of amounts that are never negative should not grow a negative axis.
    if (keepPositive && min < 0) {
      max -= min
      min = 0
    }
  }
  const raw = (max - min) / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power
  const start = Math.floor(min / step) * step
  const end = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = start; v <= end + step / 2; v += step) ticks.push(Math.round(v))
  return ticks
}

/** The index of the x position closest to `x`. */
export function nearestIndex(xs: readonly number[], x: number): number {
  let best = 0
  for (let i = 1; i < xs.length; i++) {
    if (Math.abs(xs[i] - x) < Math.abs(xs[best] - x)) best = i
  }
  return best
}

/**
 * The lowest and highest value an axis must cover. `withZero` keeps zero on it from either side:
 * an area is filled from zero, so an account in debt all along needs zero at the top.
 */
export function axisRange(
  values: number[],
  withZero: boolean,
): [number, number] {
  let min = values.length ? Math.min(...values) : 0
  let max = values.length ? Math.max(...values) : 0
  if (withZero) {
    min = Math.min(0, min)
    max = Math.max(0, max)
  } else min -= (max - min) * 0.15 || 100
  return [min, Math.max(max, min + 1)]
}
