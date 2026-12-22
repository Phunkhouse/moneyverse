// How categories are offered where one is chosen (ADR 0014). Runs in the browser, on what quick add
// was given, so it works without a connection too.
import { fullCategoryName } from '@/server/money/types.ts'

type Choice = { id: string; name: string; parentId: string | null }

/** The main category of one, among those offered. Data stored before ADR 0014 has no `parentId`. */
const mainOf = <C extends Choice>(all: readonly C[], one: Choice) =>
  one.parentId ? all.find((c) => c.id === one.parentId) : undefined

/** With the main category's name: "Jídlo · Ostatní". */
export const fullNameOf = (all: readonly Choice[], one: Choice) =>
  fullCategoryName(one.name, mainOf(all, one)?.name)

/** Short names, and the full ones only where two of those shown would look the same. */
export function shortNames(
  all: readonly Choice[],
  shown: readonly Choice[],
): Map<string, string> {
  const times = new Map<string, number>()
  const key = (c: Choice) => c.name.toLocaleLowerCase('cs-CZ')
  for (const c of shown) times.set(key(c), (times.get(key(c)) ?? 0) + 1)
  return new Map(
    shown.map((c) => [
      c.id,
      times.get(key(c))! > 1 ? fullNameOf(all, c) : c.name,
    ]),
  )
}

/**
 * Main categories with their subcategories, each group in the order given and led by its main one,
 * then the main categories without any. The groups follow their first member.
 */
export function groupCategories<C extends Choice>(all: readonly C[]) {
  const groups = new Map<string, { main: C; items: C[] }>()
  for (const one of all) {
    const main = mainOf(all, one)
    if (!main) continue
    const group = groups.get(main.id) ?? { main, items: [main] }
    group.items.push(one)
    groups.set(main.id, group)
  }
  return {
    groups: [...groups.values()],
    single: all.filter((c) => !mainOf(all, c) && !groups.has(c.id)),
  }
}
