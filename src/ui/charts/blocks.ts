// How large each part of a whole is drawn (MON-106): its area follows its amount, but it never gets
// too small for its name and amount.

/** A place in the whole, in shares of its width and height. */
export type Place = { x: number; y: number; width: number; height: number }

/** `height` in px, with the gaps around the blocks. */
export type BlockLayout = { places: Place[]; height: number }

const MOST = 4

/** The largest first; from five on, only three and the rest as one. */
export function topBlocks<T extends { minor: number }>(items: T[]) {
  const sorted = items
    .filter((item) => item.minor > 0)
    .sort((a, b) => b.minor - a.minor)
  return sorted.length > MOST
    ? { shown: sorted.slice(0, MOST - 1), rest: sorted.slice(MOST - 1) }
    : { shown: sorted, rest: [] }
}

/** Each amount's share of their sum, none below its least one; the others give up the difference. */
export function sharesOf(amounts: number[], least: number[]): number[] {
  const needed = least.reduce((sum, l) => sum + l, 0)
  if (needed >= 1) return least.map((l) => l / needed)
  const held = new Set<number>()
  for (;;) {
    const free = amounts.reduce((sum, a, i) => (held.has(i) ? sum : sum + a), 0)
    const room = least.reduce(
      (left, l, i) => (held.has(i) ? left - l : left),
      1,
    )
    const shares = amounts.map((a, i) =>
      held.has(i) ? least[i] : (a / free) * room,
    )
    const short = shares.findIndex((s, i) => !held.has(i) && s < least[i])
    if (short === -1) return shares
    held.add(short)
  }
}

/** In px, the narrowest the blocks get: on a 320 px phone, and just wide enough for the total beside. */
const NARROW = 250
const WIDE = 340

/**
 * Where up to four blocks stand, in the order given, on a phone and on a computer. `needs` is the
 * width in px each one's amount takes, `wants` the one its name's longest word takes, given where
 * there is room for all of them.
 */
export function blockLayouts(
  amounts: number[],
  needs: number[],
  wants: number[] = needs,
): { narrow: BlockLayout; wide: BlockLayout } {
  const all = amounts.map((_, i) => i)
  const sum = (of: number[]) => of.reduce((total, i) => total + amounts[i], 0)
  const width = (i: number) => Math.max(needs[i], 65)
  const row = (of: number[], space: Place, px: number) => {
    const wanted = of.map((i) => Math.max(width(i), wants[i]) / px)
    const least =
      wanted.reduce((total, w) => total + w, 0) <= 1
        ? wanted
        : of.map((i) => width(i) / px)
    const shares = sharesOf(
      of.map((i) => amounts[i]),
      least,
    )
    return shares.map((share, i) => ({
      ...space,
      x: space.x + shares.slice(0, i).reduce((a, b) => a + b, 0) * space.width,
      width: share * space.width,
    }))
  }
  const whole = { x: 0, y: 0, width: 1, height: 1 }

  /** Rows under one another, as large as what is in them. */
  const stack = (rows: number[][], space: Place, px: number, least: number) => {
    const shares = sharesOf(
      rows.map(sum),
      rows.map(() => least),
    )
    return rows.flatMap((of, i) =>
      row(
        of,
        {
          ...space,
          y: shares.slice(0, i).reduce((a, b) => a + b, 0),
          height: shares[i],
        },
        px,
      ),
    )
  }

  const [first, second, ...others] = all
  const beside = all.slice(1)
  // Whether all but the largest fit in one row, even on the narrowest phone.
  const fits = beside.reduce((total, i) => total + width(i), 0) <= NARROW
  const narrow =
    all.length <= 2
      ? { places: row(all, whole, NARROW), height: 170 }
      : fits
        ? { places: stack([[first], beside], whole, NARROW, 0.45), height: 240 }
        : {
            places: stack([[first], [second], others], whole, NARROW, 0.3),
            height: 360,
          }

  if (all.length <= 2)
    return { narrow, wide: { places: row(all, whole, WIDE), height: 256 } }
  const right = Math.max(
    width(second),
    others.reduce((total, i) => total + width(i), 0),
  )
  const [left] = sharesOf(
    [amounts[first], sum(beside)],
    [Math.max(0.3, width(first) / WIDE), Math.max(0.4, right / WIDE)],
  )
  return {
    narrow,
    wide: {
      places: [
        { ...whole, width: left },
        ...stack(
          [[second], others],
          { ...whole, x: left, width: 1 - left },
          WIDE * (1 - left),
          0.45,
        ),
      ],
      height: 256,
    },
  }
}
