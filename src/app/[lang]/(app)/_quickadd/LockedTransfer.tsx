'use client'

import { unstable_rethrow } from 'next/navigation'
import { useState, useTransition } from 'react'
import type { TransactionItem } from '@/app/_lib/money.ts'
import type { IsoDate } from '@/ui/format.ts'
import { Banner, Button, Money, Note } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { deleteTransactionAction } from './actions.ts'
import styles from './locked.module.scss'

/** The sheet of a transfer whose other account was deleted: it can only be deleted (ADR 0018). */
export function LockedTransfer({
  item,
  onDeleted,
}: {
  item: TransactionItem
  onDeleted: (message: string) => void
}) {
  const { t, formatDayLong } = useWords()

  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const remove = () =>
    start(async () => {
      setError(null)
      try {
        const result = await deleteTransactionAction(item.id)
        if (result.status === 'error') setError(result.message)
        else onDeleted(t.quickAdd.deleted(result.amount))
      } catch (error) {
        unstable_rethrow(error)
        setError(t.outbox.needsConnection)
      }
    })
  const rows = [
    [
      t.quickAdd.amount,
      <Money key="amount" minor={item.amountMinor} currency={item.currency} />,
    ],
    [t.quickAdd.fromAccount, item.accountName ?? t.accounts.deletedAccount],
    [t.quickAdd.toAccount, item.toAccountName ?? t.accounts.deletedAccount],
    [t.quickAdd.date, formatDayLong(item.date as IsoDate)],
    [t.transactions.columns.name, item.what],
    [t.transactions.note, item.note],
  ] as const
  return (
    <div className={styles.locked}>
      <dl className={styles.facts}>
        {rows.map(
          ([label, value]) =>
            value && (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
      <Note>{t.quickAdd.lockedTransfer}</Note>
      {error && <Banner tone="problem">{error}</Banner>}
      <Button variant="danger" block onClick={remove} busy={pending}>
        {t.quickAdd.delete}
      </Button>
    </div>
  )
}
