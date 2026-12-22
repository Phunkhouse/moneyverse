import type { Metadata } from 'next'
import { getWords } from '@/ui/use-words.server.ts'
import { Suspense } from 'react'
import { budgetsOverview, recurringOverview } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { PlanIcon } from '@/ui/kit/icons.tsx'
import {
  ButtonLink,
  Card,
  EmptyState,
  SkeletonBox,
  SkeletonRows,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { Budgets } from '../_budgets/Budgets.tsx'
import { periodOf } from '../_month/period.ts'
import { Calendar } from '../_recurring/Calendar.tsx'
import { Screen } from '../_shell/Screen.tsx'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import { PlanViews } from './PlanViews.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.plan.title }
}

/** Plán: budgets (R-14) and the calendar of recurring payments (R-15, R-16). */
export default function PlanPage({ searchParams }: PageProps<'/[lang]/plan'>) {
  const { t } = useWords()

  return (
    <Screen title={t.plan.title} subtitle={t.plan.subtitle}>
      <Suspense
        fallback={
          <ScreenSkeleton>
            <SkeletonBox height={190} />
            <SkeletonRows count={6} lead meta trail />
          </ScreenSkeleton>
        }
      >
        <PlanData searchParams={searchParams} />
      </Suspense>
    </Screen>
  )
}

async function PlanData({
  searchParams,
}: Pick<PageProps<'/[lang]/plan'>, 'searchParams'>) {
  const user = await requireUser()
  const [{ zobrazeni }, budgets, recurring] = await Promise.all([
    searchParams,
    budgetsOverview(user.id),
    recurringOverview(user.id),
  ])
  return (
    <PlanViews
      initial={zobrazeni === 'kalendar' ? 'kalendar' : 'rozpocty'}
      budgets={<BudgetsView data={budgets} />}
      calendar={<Calendar data={recurring} />}
    />
  )
}

function BudgetsView({
  data,
}: {
  data: Awaited<ReturnType<typeof budgetsOverview>>
}) {
  const { t, formatPeriod } = useWords()

  if (data.budgeted.length === 0 && data.others.every((c) => c.archived)) {
    return (
      <Card>
        <EmptyState
          icon={<PlanIcon />}
          title={t.budgets.emptyTitle}
          action={
            <ButtonLink href="/kategorie">{t.budgets.toCategories}</ButtonLink>
          }
        >
          {t.budgets.noCategories}
        </EmptyState>
      </Card>
    )
  }
  return (
    <Budgets
      data={data}
      period={periodOf(formatPeriod, data.month, data.monthStart)}
    />
  )
}
