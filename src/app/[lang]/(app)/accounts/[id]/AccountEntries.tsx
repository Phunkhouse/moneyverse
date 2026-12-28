'use client'

import { useState } from 'react'
import type { ListPart } from '@/app/_lib/money.ts'
import { LIST_STEP } from '@/server/money/entries.ts'
import { Note } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { LongList } from '../../_quickadd/LongList.tsx'
import { useFound } from '../../transactions/useFound.ts'

/** One account's entries: the newest, and older ones when asked for (MON-144). */
export function AccountEntries({
  newest,
  accountId,
  today,
}: {
  newest: ListPart
  accountId: string
  today: string
}) {
  const { t } = useWords()

  const [older, setOlder] = useState({ atLeast: LIST_STEP, attempt: 0 })
  const { answer, failed } = useFound(
    { newest, search: '', accountId, ...older },
    accountId,
  )
  // An answer from before a change of the entries stands until the next comes, so that the list
  // does not jump.
  const { items, totals, more } = (newest.more && answer?.found) || newest
  return (
    <>
      {failed && !more && (
        <Note tone="problem">{t.transactions.onlyNewest}</Note>
      )}
      <LongList
        label={t.accounts.transactionsTitle}
        items={items}
        totals={totals}
        today={today}
        accountId={accountId}
        more={more}
        loading={older.atLeast > items.length}
        failed={failed}
        onOlder={() =>
          setOlder({
            atLeast: items.length + LIST_STEP,
            attempt: older.attempt + 1,
          })
        }
      />
    </>
  )
}
