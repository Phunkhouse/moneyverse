// Where everything stands in the net worth graph (MON-119), in pixels; WorthGraph.tsx draws it.
import type { IsoDate } from '../format.ts'
import { smooth, type Curve, type Point } from './smooth.ts'

export type Layer = { id: string; name: string; values: (number | null)[] }

/** The least the height covers, as a share of the amount: a small purchase is not a crash. */
const LEAST_SPAN = 0.08

/** The range of one line, with some air, and of the stack, which always has zero. */
export function lineRange(values: number[]): [number, number] {
  let low = Math.min(...values)
  let high = Math.max(...values)
  const least = Math.max(Math.abs(low), Math.abs(high)) * LEAST_SPAN || 100
  if (high - low < least) {
    const middle = (low + high) / 2
    ;[low, high] = [middle - least / 2, middle + least / 2]
  }
  const air = (high - low) * 0.14
  const [from, to] = [low - air, high + air]
  // No room on the other side of zero for amounts that are never there.
  return [
    Math.min(...values) >= 0 ? Math.max(0, from) : from,
    Math.max(...values) < 0 ? Math.min(0, to) : to,
  ]
}

/** Round values inside the range, at most about `count`; the range itself is not widened to them. */
export function ticksWithin(
  [low, high]: [number, number],
  count: number,
): number[] {
  const raw = (high - low) / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= raw)! * power
  const ticks: number[] = []
  for (let n = Math.ceil(low / step); n * step <= high; n++)
    ticks.push(Math.round(n * step) || 0)
  return ticks
}

/** A layer's part above zero or below it, over the points where it has any. */
export type Band = {
  id: string
  name: string
  below: boolean
  /** The first and the last point it covers. */
  from: number
  to: number
  /** The edge toward zero and the one away from it, at every point. */
  inner: number[]
  outer: number[]
}

/** The layers on top of each other, the first at the bottom; what is owed hangs under zero. */
export function stack(layers: Layer[]): {
  bands: Band[]
  range: [number, number]
} {
  const count = layers[0]?.values.length ?? 0
  const edges = {
    above: Array<number>(count).fill(0),
    below: Array<number>(count).fill(0),
  }
  const bands = layers.flatMap(({ id, name, values }) =>
    (['above', 'below'] as const).flatMap((side) => {
      const own = values.map((v) =>
        side === 'above' ? Math.max(0, v ?? 0) : Math.min(0, v ?? 0),
      )
      const inner = edges[side]
      const outer = inner.map((edge, i) => edge + own[i])
      edges[side] = outer
      return runs(own).map(([from, to]) => ({
        id,
        name,
        below: side === 'below',
        from,
        to,
        inner,
        outer,
      }))
    }),
  )
  const low = Math.min(0, ...edges.below)
  const high = Math.max(0, ...edges.above)
  const air = (high - low || 100) * 0.04
  return { bands, range: [low && low - air, high + air] }
}

/** Where there is something, with a point more on each side, so that it grows from nothing. */
function runs(values: number[]): [number, number][] {
  const found: [number, number][] = []
  values.forEach((value, i) => {
    if (value === 0) return
    const last = found.at(-1)
    if (last && last[1] >= i) last[1] = Math.min(i + 1, values.length - 1)
    else found.push([Math.max(0, i - 1), Math.min(i + 1, values.length - 1)])
  })
  return found
}

const at = ({ x, y }: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`
const onward = (curves: Curve[]) =>
  curves.map(({ c1, c2, to }) => `C${at(c1)} ${at(c2)} ${at(to)}`).join('')
const backward = (curves: Curve[]) =>
  curves
    .toReversed()
    .map(({ from, c1, c2 }) => `C${at(c2)} ${at(c1)} ${at(from)}`)
    .join('')

export const linePath = (curves: Curve[]) =>
  curves.length ? `M${at(curves[0].from)}${onward(curves)}` : ''

/** Between two lines over the same points. */
export const areaPath = (outer: Curve[], inner: Curve[]) =>
  outer.length
    ? `${linePath(outer)}L${at(inner.at(-1)!.to)}${backward(inner)}Z`
    : ''

/** The curves of one edge between two of its points: cut from the whole, so that edges meet. */
export const curvesOf = (points: Point[], from = 0, to = points.length - 1) =>
  smooth(points).slice(from, to)

const LETTER = 7.4
/** The least a layer needs for its name to stand in it. */
const NAME_HEIGHT = 18

/**
 * Names inside the layers: all end at one place, as far right as possible, where the most of them
 * fit between their edges. `y` turns an amount into a height.
 */
export function placeNames(
  bands: Band[],
  xs: number[],
  y: (value: number) => number,
): { id: string; name: string; x: number; y: number }[] {
  const right = xs.at(-1)! - 10
  const left = xs[0] + (right - xs[0]) * 0.6
  let best: { id: string; name: string; x: number; y: number }[] = []
  for (let x = right; x >= left; x -= 16) {
    const fitting = bands.flatMap((band) => {
      const start = x - band.name.length * LETTER
      if (start < xs[band.from]) return []
      let top = -Infinity
      let bottom = Infinity
      xs.forEach((_, i) => {
        const outside = (xs[i + 1] ?? xs[i]) < start || (xs[i - 1] ?? xs[i]) > x
        if (outside) return
        const [a, b] = [y(band.inner[i]), y(band.outer[i])]
        top = Math.max(top, Math.min(a, b))
        bottom = Math.min(bottom, Math.max(a, b))
      })
      return bottom - top >= NAME_HEIGHT
        ? [{ id: band.id, name: band.name, x, y: (top + bottom) / 2 }]
        : []
    })
    if (fitting.length > best.length) best = fitting
  }
  return best
}

/** The points to write a date under: a few days, or the first day of some of the months. */
export function dateTicks(
  days: IsoDate[],
  room: number,
): { day: IsoDate; at: number; month: boolean }[] {
  const time = days.map((day) => Date.parse(day) / 86_400_000)
  const [start, end] = [time[0], time.at(-1)!]
  const share = (t: number) => (t - start) / (end - start)
  const iso = (t: number) =>
    new Date(t * 86_400_000).toISOString().slice(0, 10) as IsoDate
  if (end - start < 67) {
    const count = Math.min(room, end - start + 1)
    return Array.from({ length: count }, (_, i) =>
      Math.round(start + ((end - start) * i) / (count - 1)),
    ).map((t) => ({ day: iso(t), at: share(t), month: false }))
  }
  const firsts: number[] = []
  for (let t = start; t <= end; t++) if (iso(t).endsWith('-01')) firsts.push(t)
  const every = Math.ceil(firsts.length / room)
  // Counted from the last one, so the newest month is always named.
  return firsts
    .filter((_, i) => (firsts.length - 1 - i) % every === 0)
    .map((t) => ({ day: iso(t), at: share(t), month: true }))
}
