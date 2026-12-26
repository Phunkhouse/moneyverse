import type { Metadata } from 'next'
import { Suspense } from 'react'
import { transactionsOverview } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'

import { periodOf } from '../_month/period.ts'
import {
  Banner,
  Card,
  EmptyState,
  Money,
  Note,
  Skeleton,
  SkeletonBox,
  SkeletonButton,
  SkeletonLine,
} from '@/ui/kit/index.ts'
import { ListIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { getWords } from '@/ui/use-words.server.ts'
import { TransactionListSkeleton } from '../_quickadd/TransactionListSkeleton.tsx'
import { Screen } from '../_shell/Screen.tsx'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import { FilteredTransactions } from './FilteredTransactions.tsx'
import styles from './transactions.module.scss'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.transactions.title }
}

export default function TransactionsPage() {
  const { t } = useWords()

  return (
    <Screen
      title={t.transactions.title}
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
            <div className={styles.filters}>
              <SkeletonBox shape="field" className={styles.search} />
              <div className={styles.chipShapes}>
                {[124, 140, 128, 112].map((width) => (
                  <SkeletonButton key={width} width={width} />
                ))}
              </div>
            </div>
            {/* In the place of how many were found. */}
            <p />
            <div className={styles.panel}>
              <TransactionListSkeleton days={[3, 2, 1, 4]} />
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
  const { t } = await getWords()

  const user = await requireUser()
  const { items } = await transactionsOverview(user.id)
  return t.transactions.count(items.length)
}

async function Transactions() {
  const { t, formatPeriod } = await getWords()

  const user = await requireUser()
  const { items, totals, accounts, month, monthStart, today } =
    await transactionsOverview(user.id)
  if (items.length === 0) {
    return (
      <Card>
        <EmptyState icon={<ListIcon />} title={t.transactions.title}>
          {t.transactions.empty}
        </EmptyState>
      </Card>
    )
  }
  return (
    <>
      <Month
        month={month}
        period={periodOf(formatPeriod, month.month, monthStart)}
      />
      <FilteredTransactions
        items={items}
        totals={totals}
        accounts={accounts}
        today={today}
      />
      <Note>{t.transactions.transfersNote}</Note>
    </>
  )
}

/** This month in numbers, over all accounts; on a computer only, as on the board. */
function Month({
  month,
  period,
}: {
  month: Awaited<ReturnType<typeof transactionsOverview>>['month']
  period: string | null
}) {
  const { formatCount, formatMonthName, t } = useWords()

  const name = formatMonthName(month.month)
  const label = (what: string) => t.transactions.inMonth(what, name)
  const money = (minor: number, income = false) => (
    <Money
      figure
      minor={minor}
      currency={month.currency}
      decimals="never"
      estimated={month.estimated}
      tone={income ? 'signed' : 'plain'}
      signed={income && minor > 0}
    />
  )
  const { income, spent, saved, entries, monthTitle } = t.transactions
  return (
    <section className={styles.month} aria-label={monthTitle(name)}>
      {period && <p className={styles.period}>{period}</p>}
      <Card tint="sage">
        <div className={styles.label}>{label(income)}</div>
        <div className={styles.number}>{money(month.income, true)}</div>
      </Card>
      <Card tint="terra">
        <div className={styles.label}>{label(spent)}</div>
        <div className={styles.number}>{money(month.spent)}</div>
      </Card>
      <Card tint="slate">
        <div className={styles.label}>{label(saved)}</div>
        <div className={styles.number}>{money(month.saved)}</div>
      </Card>
      <Card tint="plum">
        <div className={styles.label}>{label(entries)}</div>
        <div className={styles.number}>{formatCount(month.entries)}</div>
      </Card>
      {month.missingRate && (
        <Banner tone="attention">{t.money.missingRate}</Banner>
      )}
    </section>
  )
}
