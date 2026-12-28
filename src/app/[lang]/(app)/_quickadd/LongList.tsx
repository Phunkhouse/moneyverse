'use client'

import { useEffect, useRef, type ComponentProps } from 'react'
import { Button, Note } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { TransactionList } from './TransactionList.tsx'
import styles from './transactions.module.scss'

type Props = ComponentProps<typeof TransactionList> & {
  /** What the list answers, where it can change; the focus stays put when it does. */
  question?: string
  /** Whether there are older entries that are not here. */
  more: boolean
  /** Whether more entries were asked for than are here. */
  loading: boolean
  /** Whether the server could not be reached for them. */
  failed: boolean
  onOlder: () => void
}

/** The newest part of a list of transactions, with "Show older" under it (MON-142, MON-144). */
export function LongList({
  question,
  more,
  loading,
  failed,
  onOlder,
  ...list
}: Props) {
  const { t } = useWords()

  // The button moves away or disappears, so the focus goes to the first entry it brought.
  const box = useRef<HTMLDivElement>(null)
  const focusFrom = useRef<{ index: number; question?: string } | null>(null)
  const { items } = list
  useEffect(() => {
    if (failed || focusFrom.current?.question !== question)
      focusFrom.current = null
    const from = focusFrom.current
    if (!from || items.length <= from.index) return
    focusFrom.current = null
    box.current
      ?.querySelectorAll<HTMLElement>('[role="row"] button')
      .item(from.index)
      ?.focus({ preventScroll: true })
  }, [items, failed, question])

  return (
    <div ref={box}>
      <TransactionList {...list} />
      {more && (
        <div className={styles.older}>
          <Button
            variant="ghost"
            onClick={() => {
              focusFrom.current = { index: items.length, question }
              onOlder()
            }}
            busy={loading && !failed}
            busyLabel={t.transactions.loadingOlder}
          >
            {t.transactions.showOlder}
          </Button>
          {failed && <Note tone="problem">{t.transactions.onlyNewest}</Note>}
        </div>
      )}
    </div>
  )
}
