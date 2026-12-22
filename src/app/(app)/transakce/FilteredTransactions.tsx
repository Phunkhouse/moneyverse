'use client'

import { useEffect, useMemo, useState } from 'react'
import type { TransactionItem } from '@/app/_lib/money.ts'
import type { DayTotal } from '@/server/money/entries.ts'
import { SEARCH_MAX_LENGTH, tidyQuery } from '@/server/money/search.ts'
import { ChoiceChips, Money, Note, SearchField } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import { TransactionList } from '../_quickadd/TransactionList.tsx'
import { searchTotalsAction, type FoundTotals } from './actions.ts'
import { transactionSearch } from './search.ts'
import styles from './transakce.module.scss'

type Totals = Record<string, DayTotal>
type Props = {
  items: TransactionItem[]
  totals: Totals
  /** The accounts to filter by, each with its own day totals. */
  accounts: { id: string; name: string; totals: Totals }[]
  today: string
}

const ALL = 'all'
const NONE: Totals = {}
/** How long typing rests before the server is asked for the total. */
const REST_MS = 250

/** The list with its search and its filter by account. */
export function FilteredTransactions({
  items,
  totals,
  accounts,
  today,
}: Props) {
  const [chosen, setChosen] = useState(ALL)
  const [query, setQuery] = useState('')
  // Undefined for all accounts, and once the chosen one's last entry is deleted.
  const account = accounts.find((a) => a.id === chosen)
  const accountId = account?.id
  // Spaces and case change nothing, so they ask for nothing new.
  const search = tidyQuery(query)
  const found = useFoundTotals(items, search, accountId)
  const shown = useMemo(() => {
    const matches = transactionSearch(search)
    return items.filter(
      (item) =>
        (!accountId ||
          item.accountId === accountId ||
          item.toAccountId === accountId) &&
        matches(item),
    )
  }, [items, search, accountId])

  return (
    <>
      <div className={styles.filters}>
        <SearchField
          label={cs.transactions.search}
          placeholder={cs.transactions.searchIn}
          value={query}
          onValueChange={setQuery}
          maxLength={SEARCH_MAX_LENGTH}
          className={styles.search}
        />
        {accounts.length > 1 && (
          <ChoiceChips
            label={cs.transactions.filter}
            hideLabel
            scroll
            options={[
              { value: ALL, label: cs.transactions.allAccounts },
              ...accounts.map((a) => ({ value: a.id, label: a.name })),
            ]}
            value={accountId ?? ALL}
            onValueChange={setChosen}
            className={styles.filter}
          />
        )}
      </div>
      {/* Always there, so that screen readers hear it change. */}
      <p
        aria-live="polite"
        aria-atomic="true"
        className={search ? styles.found : undefined}
      >
        {search && shown.length > 0 && (
          <>
            {cs.transactions.count(shown.length)}
            {found?.sum && ' · '}
            {found?.sum === 'missingRate' && cs.transactions.noRate}
            {found?.sum && found.sum !== 'missingRate' && (
              <b>
                {found.sum.converted && '≈ '}
                <Money
                  minor={found.sum.minor}
                  currency={found.sum.currency}
                  signed={found.sum.minor > 0}
                  estimated={found.sum.estimated}
                />
              </b>
            )}
          </>
        )}
        {search && shown.length === 0 && cs.transactions.nothingFound}
      </p>
      {shown.length > 0 ? (
        <div className={styles.panel}>
          <TransactionList
            label={account?.name ?? cs.transactions.title}
            items={shown}
            totals={
              search ? (found?.totals ?? NONE) : (account?.totals ?? totals)
            }
            today={today}
            accountId={accountId}
          />
        </div>
      ) : (
        <Note>
          {account
            ? cs.transactions.tryAllAccounts
            : cs.transactions.tryAnotherWord}
        </Note>
      )}
    </>
  )
}

/** The totals of what is found, once the server has them; asked again when an entry changes. */
function useFoundTotals(
  items: TransactionItem[],
  search: string,
  accountId: string | undefined,
): FoundTotals | null {
  const [answer, setAnswer] = useState<{
    items: TransactionItem[]
    search: string
    accountId: string | undefined
    found: FoundTotals
  } | null>(null)
  useEffect(() => {
    if (!search) return
    let current = true
    const timer = setTimeout(async () => {
      try {
        const found = await searchTotalsAction(search, accountId ?? null)
        if (current) setAnswer({ items, search, accountId, found })
      } catch {
        // Offline, for example: the list still filters, without its totals.
      }
    }, REST_MS)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [items, search, accountId])
  return answer?.items === items &&
    answer.search === search &&
    answer.accountId === accountId
    ? answer.found
    : null
}
