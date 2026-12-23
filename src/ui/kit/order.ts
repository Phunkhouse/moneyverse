// Where a dragged row of OrderList goes. Pure, so it is tested without a browser.

/** The list with the item at `from` moved to `to`. */
export function moved<T>(items: readonly T[], from: number, to: number): T[] {
  const rest = items.toSpliced(from, 1)
  return rest.toSpliced(to, 0, items[from])
}

/**
 * The place a row dragged `by` pixels takes: past every row whose middle its own middle has
 * crossed. `rows` are measured before the drag.
 */
export function dropAt(
  rows: readonly { top: number; height: number }[],
  from: number,
  by: number,
): number {
  const middle = (i: number) => rows[i].top + rows[i].height / 2
  const at = middle(from) + by
  let to = from
  while (to + 1 < rows.length && at > middle(to + 1)) to++
  while (to > 0 && to <= from && at < middle(to - 1)) to--
  return to
}

/** Which way another row makes room while one is dragged: up (-1), down (1) or not at all. */
export function shiftOf(
  index: number,
  { from, to }: { from: number; to: number },
): -1 | 0 | 1 {
  if (index > from && index <= to) return -1
  if (index < from && index >= to) return 1
  return 0
}
