import type { Metadata } from 'next'
import { Suspense } from 'react'
import { transactionsOverview } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import type { MonthInNumbers } from '@/server/money/entries.ts'
import { formatMonthName } from '@/ui/format.ts'
import { periodOf } from '../_month/period.ts'
import {
  Banner,
  Card,
  EmptyState,
  Money,
  Note,
  Skeleton,
  SkeletonLine,
} from '@/ui/kit/index.ts'
import { ListIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { TransactionListSkeleton } from '../_quickadd/TransactionListSkeleton.tsx'
import { Screen } from '../_shell/Screen.tsx'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import { FilteredTransactions } from './FilteredTransactions.tsx'
import styles from './transakce.module.scss'

export const metadata: Metadata = { title: cs.transactions.title }

export default function TransactionsPage() {
  return (
    <Screen
      back={{ href: '/', label: cs.transactions.back, phoneOnly: true }}
      title={cs.transactions.title}
      subtitle={
        <Suspense
          fallback={
            <Skeleton announce={false}>
              <SkeletonLine width={80} />
            </Skeleton>
          }
        >
          <Count />
        </Suspense>
      }
    >
      <Suspense
        fallback={
          <ScreenSkeleton>
            <div className={styles.month}>
              {(['sage', 'terra', 'slate', 'plum'] as const).map((tint) => (
                <Card key={tint} tint={tint}>
                  <div className={styles.label}>
                    <SkeletonLine width={112} />
                  </div>
                  <div className={styles.number}>
                    <SkeletonLine width={128} />
                  </div>
                </Card>
              ))}
            </div>
            <div className={styles.panel}>
              <TransactionListSkeleton days={[2, 3, 2]} />
            </div>
          </ScreenSkeleton>
        }
      >
        <Transactions />
      </Suspense>
    </Screen>
  )
}

async function Count() {
  const user = await requireUser()
  const { items } = await transactionsOverview(user.id)
  return cs.transactions.count(items.length)
}

async function Transactions() {
  const user = await requireUser()
  const { items, totals, accounts, month, monthStart, today } =
    await transactionsOverview(user.id)
  if (items.length === 0) {
    return (
      <Card>
        <EmptyState icon={<ListIcon />} title={cs.transactions.title}>
          {cs.transactions.empty}
        </EmptyState>
      </Card>
    )
  }
  return (
    <>
      <Month month={month} period={periodOf(month.month, monthStart)} />
      <FilteredTransactions
        items={items}
        totals={totals}
        accounts={accounts}
        today={today}
      />
      <Note>{cs.transactions.transfersNote}</Note>
    </>
  )
}

/** This month in numbers, over all accounts; on a computer only, as on the board. */
function Month({
  month,
  period,
}: {
  month: MonthInNumbers
  period: string | null
}) {
  const name = formatMonthName(month.month)
  const label = (what: string) => cs.transactions.inMonth(what, name)
  const money = (minor: number, income = false) => (
    <Money
      minor={minor}
      currency="CZK"
      decimals="never"
      estimated={month.estimated}
      tone={income ? 'signed' : 'plain'}
      signed={income && minor > 0}
    />
  )
  const { income, spent, saved, entries, monthTitle } = cs.transactions
  return (
    <section className={styles.month} aria-label={monthTitle(name)}>
      {period && <p className={styles.period}>{period}</p>}
      <Card tint="sage">
        <div className={styles.label}>{label(income)}</div>
        <div className={styles.number}>{money(month.incomeCzk, true)}</div>
      </Card>
      <Card tint="terra">
        <div className={styles.label}>{label(spent)}</div>
        <div className={styles.number}>{money(month.spentCzk)}</div>
      </Card>
      <Card tint="slate">
        <div className={styles.label}>{label(saved)}</div>
        <div className={styles.number}>{money(month.savedCzk)}</div>
      </Card>
      <Card tint="plum">
        <div className={styles.label}>{label(entries)}</div>
        <div className={styles.number}>
          {month.entries.toLocaleString('cs-CZ')}
        </div>
      </Card>
      {month.missingRate && (
        <Banner tone="attention">{cs.money.missingRate}</Banner>
      )}
    </section>
  )
}
