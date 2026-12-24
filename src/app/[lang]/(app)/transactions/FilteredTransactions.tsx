'use client'

import { useEffect, useMemo, useState } from 'react'
import type { TransactionItem } from '@/app/_lib/money.ts'
import type { DayTotal } from '@/server/money/entries.ts'
import { SEARCH_MAX_LENGTH, tidyQuery } from '@/server/money/search.ts'
import type { AccountLook } from '@/server/money/types.ts'
import {
  AccountMark,
  ChoiceChips,
  Money,
  Note,
  SearchField,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { TransactionList } from '../_quickadd/TransactionList.tsx'
import { searchTotalsAction, type FoundTotals } from './actions.ts'
import { transactionSearch } from './search.ts'
import styles from './transactions.module.scss'

type Totals = Record<string, DayTotal>
type Props = {
  items: TransactionItem[]
  totals: Totals
  /** The accounts to filter by, each with its own day totals. */
  accounts: (AccountLook & {
    id: string
    name: string
    /** The hash of its own picture, if it has one (R-29). */
    picture: string | null
    totals: Totals
  })[]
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
  const { t } = useWords()

  const [chosen, setChosen] = useState(ALL)
  const [query, setQuery] = useState('')
  // Undefined for all accounts, and once the chosen one's last entry is deleted.
  const account = accounts.find((a) => a.id === chosen)
  const accountId = account?.id
  // Spaces and case change nothing, so they ask for nothing new.
  const search = tidyQuery(query)
  const found = useFoundTotals(items, search, accountId)
  const shown = useMemo(() => {
    const matches = transactionSearch(t, search)
    return items.filter(
      (item) =>
        (!accountId ||
          item.accountId === accountId ||
          item.toAccountId === accountId) &&
        matches(item),
    )
  }, [items, search, accountId, t])

  return (
    <>
      <div className={styles.filters}>
        <SearchField
          label={t.transactions.search}
          placeholder={t.transactions.searchIn}
          value={query}
          onValueChange={setQuery}
          maxLength={SEARCH_MAX_LENGTH}
          className={styles.search}
        />
        {accounts.length > 1 && (
          <ChoiceChips
            label={t.transactions.filter}
            hideLabel
            scroll
            options={[
              { value: ALL, label: t.transactions.allAccounts },
              ...accounts.map((a) => ({
                value: a.id,
                label: a.name,
                icon: <AccountMark account={a} />,
              })),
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
            {t.transactions.count(shown.length)}
            {found?.sum && ' · '}
            {found?.sum === 'missingRate' && t.transactions.noRate}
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
        {search && shown.length === 0 && t.transactions.nothingFound}
      </p>
      {shown.length > 0 ? (
        <div className={styles.panel}>
          <TransactionList
            label={account?.name ?? t.transactions.title}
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
            ? t.transactions.tryAllAccounts
            : t.transactions.tryAnotherWord}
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
