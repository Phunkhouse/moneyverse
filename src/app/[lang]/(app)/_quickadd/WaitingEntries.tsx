'use client'

import Link from 'next/link'
import { useState, useSyncExternalStore } from 'react'
import type { WaitingEntry } from '@/app/_outbox/entry.ts'
import {
  getServerState,
  getState,
  subscribe,
  type OutboxState,
} from '@/app/_outbox/outbox.ts'
import type { IsoDate } from '@/ui/format.ts'
import {
  Banner,
  Button,
  Money,
  Note,
  Row,
  RowList,
  Sheet,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import type { Messages } from '@/ui/messages/index.ts'
import { useSteady } from './press.ts'
import { useQuickAdd } from './QuickAddProvider.tsx'
import styles from './quickadd.module.scss'

/**
 * Says at the top of every screen that the app is offline or that new entries wait on this
 * device, and lists them (R-5, ADR 0012). They are in no sums, which the server computes.
 */
export function WaitingEntries() {
  const { t } = useWords()

  const { entries, trouble } = useSteady(
    useSyncExternalStore(subscribe, getState, getServerState),
  )
  const { dismiss } = useQuickAdd()
  const [listed, setListed] = useState(false)
  const notice = noticeOf(t, entries, trouble)
  return (
    <>
      {/* Always there, so a screen reader hears the notice appear. */}
      <div className={styles.waiting} aria-live="polite">
        {notice && (
          <Banner
            tone={notice.tone}
            alert={false}
            action={
              notice.signIn ? (
                <Link href="/sign-in">{t.outbox.signIn}</Link>
              ) : (
                entries.length > 0 && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      dismiss()
                      setListed(true)
                    }}
                  >
                    {t.outbox.show}
                  </Button>
                )
              )
            }
          >
            {notice.words}
          </Banner>
        )}
      </div>
      <Sheet
        open={listed && entries.length > 0}
        onClose={() => setListed(false)}
        title={t.outbox.title}
      >
        <div className={styles.waitingList}>
          <Note>{t.outbox.hint}</Note>
          <WaitingList entries={entries} onOpen={() => setListed(false)} />
        </div>
      </Sheet>
    </>
  )
}

/** The waiting entries as rows; a tap opens one to change or delete it. */
export function WaitingList({
  entries,
  onOpen,
}: {
  entries: WaitingEntry[]
  onOpen?: () => void
}) {
  const { openWaiting } = useQuickAdd()
  return (
    <RowList>
      {entries.map((entry) => (
        <li key={entry.id}>
          <WaitingRow
            entry={entry}
            onClick={() => {
              onOpen?.()
              openWaiting(entry)
            }}
          />
        </li>
      ))}
    </RowList>
  )
}

function noticeOf(
  t: Messages,
  entries: WaitingEntry[],
  trouble: OutboxState['trouble'],
): { tone: 'neutral' | 'attention'; words: string; signIn?: boolean } | null {
  const n = entries.length
  const refused = entries.filter((e) => e.problem).length
  if (refused)
    return { tone: 'attention', words: t.outbox.refusedCount(refused) }
  if (trouble === 'offline')
    return {
      tone: 'neutral',
      words: n ? t.outbox.offlineWaiting(n) : t.outbox.offline,
    }
  if (!n) return null
  if (trouble === 'signed-out')
    return { tone: 'attention', words: t.outbox.signedOut(n), signIn: true }
  if (trouble === 'server')
    return { tone: 'neutral', words: t.outbox.serverWaiting(n) }
  return null
}

function WaitingRow({
  entry: { payload, look, problem },
  onClick,
}: {
  entry: WaitingEntry
  onClick: () => void
}) {
  const { formatDayMonth } = useWords()

  const income = payload.kind === 'income'
  return (
    <Row
      title={payload.what?.trim() || look.category}
      meta={
        <>
          {formatDayMonth(payload.date as IsoDate)} · {look.account}
          {problem && <span className={styles.problem}>{problem}</span>}
        </>
      }
      trail={
        <Money
          minor={
            payload.kind === 'expense' ? -look.amountMinor : look.amountMinor
          }
          currency={look.currency}
          signed={income}
        />
      }
      onClick={onClick}
    />
  )
}
