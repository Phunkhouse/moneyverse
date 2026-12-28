'use client'

import { useEffect, useRef, useState } from 'react'
import type { ListPart } from '@/app/_lib/money.ts'
import { LIST_STEP } from '@/server/money/entries.ts'
import { findTransactionsAction, type Found } from './actions.ts'

/** How long typing rests before the server is asked. */
const REST_MS = 250

type Question = {
  /** What the server drew; a new object whenever it draws the screen. */
  newest: ListPart
  search: string
  accountId: string | undefined
  atLeast: number
  /** Grows with every press of "Show older", so that a failed one can be tried again. */
  attempt: number
}

const same = (a: Question | null, b: Question) =>
  a?.newest === b.newest &&
  a.search === b.search &&
  a.accountId === b.accountId &&
  a.atLeast === b.atLeast &&
  a.attempt === b.attempt

/**
 * What the server last found, and whether it could not be reached for what is asked now. It is asked
 * when older entries may matter or a search needs its totals, and again when an entry changes.
 * `drawnFor` is the account whose entries `newest` has, if only one's.
 */
export function useFound(
  { newest, search, accountId, atLeast, attempt }: Question,
  drawnFor?: string,
) {
  const [answer, setAnswer] = useState<(Question & { found: Found }) | null>(
    null,
  )
  const [failure, setFailure] = useState<Question | null>(null)
  const lastSearch = useRef('')
  const ask =
    search !== '' ||
    (newest.more && (accountId !== drawnFor || atLeast > LIST_STEP))
  useEffect(() => {
    const typed = search !== lastSearch.current
    lastSearch.current = search
    if (!ask) return
    let current = true
    const question = { newest, search, accountId, atLeast, attempt }
    const timer = setTimeout(
      async () => {
        try {
          const found = await findTransactionsAction(
            search,
            accountId ?? null,
            // With every entry here, all their days need totals.
            newest.more ? atLeast : newest.count,
          )
          if (!current) return
          setAnswer({ ...question, found })
          // The same question may have failed before.
          setFailure(null)
        } catch {
          // Offline, for example: the list still filters what it has, without totals.
          if (current) setFailure(question)
        }
      },
      typed ? REST_MS : 0,
    )
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [ask, newest, search, accountId, atLeast, attempt])
  return {
    answer,
    failed:
      ask && same(failure, { newest, search, accountId, atLeast, attempt }),
  }
}
