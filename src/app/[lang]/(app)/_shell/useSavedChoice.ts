'use client'

import { useEffect, useRef } from 'react'

type Result = { status: 'ok' } | { status: 'error'; message: string }

/**
 * Saves a setting's choices one after another, each compared with what the one before it left on
 * the server. `value` alone is late: it changes only once the page is refreshed, so choosing the
 * first value again would look like no change. `before` is what Undo returns to.
 */
export function useSavedChoice<V>(
  value: V,
  action: (next: V) => Promise<Result>,
) {
  const saved = useRef(value)
  const last = useRef<Promise<unknown>>(Promise.resolve())
  useEffect(() => {
    saved.current = value
  }, [value])

  return function save(next: V) {
    const run = last.current.then(
      async (): Promise<{ result: Result; before: V; changed: boolean }> => {
        const before = saved.current
        if (next === before)
          return { result: { status: 'ok' }, before, changed: false }
        const result = await action(next)
        if (result.status === 'ok') saved.current = next
        return { result, before, changed: true }
      },
    )
    // One that fails does not stop the next.
    last.current = run.catch(() => {})
    return run
  }
}
