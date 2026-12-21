'use client'

import { useState } from 'react'
import type { TransactionItem } from '@/app/_lib/money.ts'
import type { DayTotal } from '@/server/money/entries.ts'
import { ChoiceChips } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import { TransactionList } from '../_quickadd/TransactionList.tsx'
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

/** The list with its filter by account. */
export function FilteredTransactions({
  items,
  totals,
  accounts,
  today,
}: Props) {
  const [chosen, setChosen] = useState(ALL)
  // Undefined for all accounts, and once the chosen one's last entry is deleted.
  const account = accounts.find((a) => a.id === chosen)
  return (
    <>
      {accounts.length > 1 && (
        <ChoiceChips
          label={cs.transactions.filter}
          hideLabel
          scroll
          options={[
            { value: ALL, label: cs.transactions.allAccounts },
            ...accounts.map((a) => ({ value: a.id, label: a.name })),
          ]}
          value={account?.id ?? ALL}
          onValueChange={setChosen}
          className={styles.filter}
        />
      )}
      <div className={styles.panel}>
        <TransactionList
          label={account?.name ?? cs.transactions.title}
          items={
            account
              ? items.filter(
                  (item) =>
                    item.accountId === account.id ||
                    item.toAccountId === account.id,
                )
              : items
          }
          totals={account?.totals ?? totals}
          today={today}
          accountId={account?.id}
        />
      </div>
    </>
  )
}
