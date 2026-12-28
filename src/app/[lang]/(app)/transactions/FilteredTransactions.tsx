'use client'

import { useMemo, useState } from 'react'
import type { ListPart } from '@/app/_lib/money.ts'
import { LIST_STEP, type DayTotal } from '@/server/money/entries.ts'
import { SEARCH_MAX_LENGTH, tidyQuery } from '@/server/money/search.ts'
import type { AccountLook } from '@/server/money/types.ts'
import {
  AccountMark,
  ChoiceChips,
  Money,
  Note,
  SearchField,
  Skeleton,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { LongList } from '../_quickadd/LongList.tsx'
import { TransactionListSkeleton } from '../_quickadd/TransactionListSkeleton.tsx'
import { transactionSearch } from './search.ts'
import styles from './transactions.module.scss'
import { useFound } from './useFound.ts'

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

  const showOlder = () =>
    setOlder({
      search,
      accountId,
      atLeast: items.length + LIST_STEP,
      attempt: older.attempt + 1,
    })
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
        <div className={styles.panel}>
          <LongList
            question={`${accountId} ${search}`}
            label={account?.name ?? t.transactions.title}
            items={items}
            totals={totals}
            today={today}
            accountId={accountId}
            more={more}
            loading={atLeast > items.length}
            failed={failed}
            onOlder={showOlder}
          />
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
