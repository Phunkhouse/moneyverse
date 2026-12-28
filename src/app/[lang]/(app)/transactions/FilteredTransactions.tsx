'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { ListPart } from '@/app/_lib/money.ts'
import { LIST_STEP, type DayTotal } from '@/server/money/entries.ts'
import { SEARCH_MAX_LENGTH, tidyQuery } from '@/server/money/search.ts'
import type { AccountLook } from '@/server/money/types.ts'
import {
  AccountMark,
  Button,
  ChoiceChips,
  Money,
  Note,
  SearchField,
  Skeleton,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { TransactionList } from '../_quickadd/TransactionList.tsx'
import { TransactionListSkeleton } from '../_quickadd/TransactionListSkeleton.tsx'
import { findTransactionsAction, type Found } from './actions.ts'
import { transactionSearch } from './search.ts'
import styles from './transactions.module.scss'

type Totals = Record<string, DayTotal>
type Props = {
  /** The newest entries of all accounts; a new object whenever the server draws the screen. */
  newest: ListPart
  /** The accounts to filter by, each with its own totals of the same days. */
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
/** How long typing rests before the server is asked. */
const REST_MS = 250

/**
 * The list with its search and its filter by account. It holds the newest entries only (MON-142):
 * the server looks through the older ones, and until it answers the list shows what is found among
 * those already here.
 */
export function FilteredTransactions({ newest, accounts, today }: Props) {
  const { t } = useWords()

  const [chosen, setChosen] = useState(ALL)
  const [query, setQuery] = useState('')
  // Undefined for all accounts, and once the chosen one's last entry is deleted.
  const account = accounts.find((a) => a.id === chosen)
  const accountId = account?.id
  // Spaces and case change nothing, so they ask for nothing new.
  const search = tidyQuery(query)
  const [older, setOlder] = useState({
    search,
    accountId,
    atLeast: LIST_STEP,
    attempt: 0,
  })
  const atLeast =
    older.search === search && older.accountId === accountId
      ? older.atLeast
      : LIST_STEP
  const { answer, failed } = useFound({
    newest,
    search,
    accountId,
    atLeast,
    attempt: older.attempt,
  })

  const matching = useMemo(() => {
    // Typing on narrows down what the last answer found, older entries too.
    const from =
      answer &&
      answer.accountId === accountId &&
      search.startsWith(answer.search)
        ? answer.found.items
        : newest.items
    const matches = transactionSearch(t, search)
    return (newest.more ? from : newest.items).filter(
      (item) =>
        (!accountId ||
          item.accountId === accountId ||
          item.toAccountId === accountId) &&
        matches(item),
    )
  }, [answer, newest, search, accountId, t])

  // The answer to this very question. One from before a change of the entries, or with fewer of
  // them, still stands until the next comes, so that the list does not jump.
  const found =
    answer?.search === search && answer.accountId === accountId
      ? answer.found
      : null
  /** Every entry is here, so the list itself is always up to date and complete. */
  const whole = !newest.more
  /** All accounts and no search: what the server drew, until older entries come. */
  const plain = !search && !accountId && (whole || !found)
  const part = whole || plain ? null : found
  /** Whether it is known what is found among the older entries too. */
  const settled = whole || plain || part !== null
  const items = plain ? newest.items : (part?.items ?? matching)
  const count = part?.count ?? items.length
  const more = plain ? newest.more : !!part?.more
  // A sum from before a change would not match the whole list, which has it already.
  const summed = whole && answer?.newest !== newest ? null : found
  const totals = search
    ? (summed?.totals ?? NONE)
    : (part?.totals ?? account?.totals ?? newest.totals)
  const sum = search ? summed?.sum : null

  // The button moves away or disappears, so the focus goes to the first entry it brought.
  const panel = useRef<HTMLDivElement>(null)
  const focusFrom = useRef<number | null>(null)
  useEffect(() => {
    if (failed) focusFrom.current = null
    const from = focusFrom.current
    if (from === null || items.length <= from) return
    focusFrom.current = null
    panel.current
      ?.querySelectorAll<HTMLElement>('[role="row"] button')
      .item(from)
      ?.focus({ preventScroll: true })
  }, [items, failed])
  const showOlder = () => {
    focusFrom.current = items.length
    setOlder({
      search,
      accountId,
      atLeast: items.length + LIST_STEP,
      attempt: older.attempt + 1,
    })
  }
  const loadingOlder = more && !failed && atLeast > items.length
  const problem = failed && !whole && (
    <Note tone="problem">{t.transactions.onlyNewest}</Note>
  )

  return (
    <>
      <div className={styles.filters}>
        <SearchField
          label={t.transactions.search}
          placeholder={t.transactions.searchIn}
          value={query}
          onValueChange={(next) => {
            focusFrom.current = null
            setQuery(next)
          }}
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
            onValueChange={(next) => {
              focusFrom.current = null
              setChosen(next)
            }}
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
        {search && settled && items.length > 0 && (
          <>
            {t.transactions.count(count)}
            {sum && ' · '}
            {sum === 'missingRate' && t.transactions.noRate}
            {sum && sum !== 'missingRate' && (
              <b>
                {sum.converted && '≈ '}
                <Money
                  minor={sum.minor}
                  currency={sum.currency}
                  signed={sum.minor > 0}
                  estimated={sum.estimated}
                />
              </b>
            )}
          </>
        )}
        {search && settled && items.length === 0 && t.transactions.nothingFound}
      </p>
      {!more && problem}
      {items.length > 0 ? (
        <div className={styles.panel} ref={panel}>
          <TransactionList
            label={account?.name ?? t.transactions.title}
            items={items}
            totals={totals}
            today={today}
            accountId={accountId}
          />
          {more && (
            <div className={styles.older}>
              <Button
                variant="ghost"
                onClick={showOlder}
                busy={loadingOlder}
                busyLabel={t.transactions.loadingOlder}
              >
                {t.transactions.showOlder}
              </Button>
              {problem}
            </div>
          )}
        </div>
      ) : settled ? (
        <Note>
          {account
            ? t.transactions.tryAllAccounts
            : t.transactions.tryAnotherWord}
        </Note>
      ) : (
        !failed && (
          <Skeleton>
            <div className={styles.panel}>
              <TransactionListSkeleton days={[2, 1]} />
            </div>
          </Skeleton>
        )
      )}
    </>
  )
}

type Question = {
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
 */
function useFound({ newest, search, accountId, atLeast, attempt }: Question) {
  const [answer, setAnswer] = useState<(Question & { found: Found }) | null>(
    null,
  )
  const [failure, setFailure] = useState<Question | null>(null)
  const lastSearch = useRef('')
  const ask =
    search !== '' ||
    (newest.more && (accountId !== undefined || atLeast > LIST_STEP))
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
