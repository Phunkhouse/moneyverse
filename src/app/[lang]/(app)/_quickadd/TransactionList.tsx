'use client'

import type { TransactionItem } from '@/app/_lib/money.ts'
import type { DayTotal } from '@/server/money/entries.ts'
import type { IsoDate } from '@/ui/format.ts'
import { Money, SpotIcon } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import type { Words } from '@/ui/words.ts'
import { useQuickAdd } from './QuickAddProvider.tsx'
import styles from './transactions.module.scss'

type Props = {
  /** The table's name for screen readers. */
  label: string
  /** Newest first. */
  items: TransactionItem[]
  /** Each day's total, summed on the server. */
  totals: Record<string, DayTotal>
  today: string
  /** Only one account's entries: a transfer shows as money in or out of this account. */
  accountId?: string
}

function dayLabel({ t, formatDayShort }: Words, day: string, today: string) {
  if (day === today) return t.transactions.today
  const yesterday = new Date(`${today}T00:00:00Z`)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)
  if (day === yesterday.toISOString().slice(0, 10))
    return t.transactions.yesterday
  return formatDayShort(day as IsoDate, today as IsoDate)
}

/**
 * Transactions by day; a tap opens the edit sheet (AC-3). One table for both looks: where it is
 * narrow, rows under a heading for each day; where there is room, columns with the day in each
 * row. The roles are written out because the layout is a grid, not the browser's table.
 */
export function TransactionList({
  label,
  items,
  totals,
  today,
  accountId,
}: Props) {
  const words = useWords()
  const { t } = words

  const days: { day: string; items: TransactionItem[] }[] = []
  for (const item of items) {
    let group = days.at(-1)
    if (!group || group.day !== item.date) {
      group = { day: item.date, items: [] }
      days.push(group)
    }
    group.items.push(item)
  }
  const { columns } = t.transactions
  return (
    <div className={styles.list} role="table" aria-label={label}>
      <div role="rowgroup" className={styles.columns}>
        <div role="row" className={styles.row}>
          <span role="columnheader">{columns.date}</span>
          <span role="columnheader">{columns.name}</span>
          <span role="columnheader">{columns.category}</span>
          <span role="columnheader">{columns.account}</span>
          <span role="columnheader" className={styles.amount}>
            {columns.amount}
          </span>
        </div>
      </div>
      {days.map(({ day, items }) => (
        <div role="rowgroup" key={day} className={styles.day}>
          <div role="row" className={styles.dayhead}>
            <span role="rowheader">{dayLabel(words, day, today)}</span>
            <span role="cell">
              {totals[day] && <Total total={totals[day]} />}
            </span>
          </div>
          {items.map((item) => (
            <TransactionRow
              key={item.id}
              item={item}
              day={dayLabel(words, day, today)}
              accountId={accountId}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

function Total({
  total: { total, foreign, converted, estimated },
}: {
  total: DayTotal
}) {
  const { t } = useWords()

  return (
    <>
      {foreign && (
        <Money
          minor={foreign.minor}
          currency={foreign.currency}
          signed={foreign.minor > 0}
        />
      )}
      {foreign && total !== null && ' · '}
      {!foreign && total === null && t.transactions.noRate}
      {total !== null && (
        <span className={styles.total}>
          {converted && '≈ '}
          <Money {...total} signed={total.minor > 0} estimated={estimated} />
        </span>
      )}
    </>
  )
}

function TransactionRow({
  item,
  day,
  accountId,
}: {
  item: TransactionItem
  day: string
  accountId?: string
}) {
  const { t } = useWords()

  const { data, open } = useQuickAdd()
  const isTransfer = item.kind === 'transfer'
  const category = isTransfer
    ? t.transactions.transfer
    : (item.categoryName ?? '')
  const from = item.accountName ?? t.accounts.deletedAccount
  const account = isTransfer
    ? `${from} → ${item.toAccountName ?? t.accounts.deletedAccount}`
    : from
  // On the target account's page, an incoming transfer shows what arrived there.
  const incoming =
    isTransfer && accountId !== undefined && item.toAccountId === accountId
  const minor = incoming
    ? (item.toAmountMinor ?? item.amountMinor)
    : item.amountMinor
  const currency = incoming ? (item.toCurrency ?? item.currency) : item.currency
  const signed =
    item.kind === 'income' || incoming
      ? minor
      : item.kind === 'expense' || (isTransfer && accountId === item.accountId)
        ? -minor
        : minor
  // In a list of all accounts a transfer is neither spending nor income: no sign, no colour.
  const gain = signed > 0 && (!isTransfer || incoming)
  const id = (part: string) => `${item.id}-${part}`
  return (
    // A click anywhere in the row opens it, the button's own too: it is there for the keyboard and
    // screen readers, named by the whole row.
    <div
      role="row"
      className={`${styles.row} ${styles.entry}`}
      onClick={data ? () => open(item) : undefined}
    >
      <span role="cell" className={styles.wide}>
        {day}
      </span>
      <div role="cell" className={styles.name}>
        <SpotIcon
          name={isTransfer ? 'transfer' : (item.categoryIcon ?? 'tag')}
          tint={item.categoryColor ?? undefined}
        />
        <div className={styles.text}>
          {data ? (
            <button
              type="button"
              className={styles.title}
              aria-labelledby={`${id('title')} ${id('meta')} ${id('amount')}`}
            >
              <span id={id('title')}>{item.what || category}</span>
            </button>
          ) : (
            <span className={styles.title}>{item.what || category}</span>
          )}
          <span className={styles.meta} id={id('meta')}>
            <span className={styles.narrow}>
              {isTransfer ? account : `${category} · ${account}`}
              {item.note && ' · '}
            </span>
            {item.note}
          </span>
        </div>
      </div>
      <span role="cell" className={styles.wide}>
        {category}
      </span>
      <span role="cell" className={`${styles.wide} ${styles.account}`}>
        {account}
      </span>
      <span role="cell" className={styles.amount} id={id('amount')}>
        <Money
          minor={signed}
          currency={currency}
          // Expenses in ink with a minus, income in green (prototype); debts are red elsewhere.
          tone={gain ? 'signed' : 'plain'}
          signed={gain}
        />
        {!isTransfer && item.converted && (
          <span className={styles.converted}>
            ≈ <Money {...item.converted} />
          </span>
        )}
      </span>
    </div>
  )
}
