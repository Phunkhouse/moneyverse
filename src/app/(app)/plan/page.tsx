import type { Metadata } from 'next'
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
import { cs } from '@/ui/messages.ts'
import { Budgets } from '../_budgets/Budgets.tsx'
import { periodOf } from '../_month/period.ts'
import { Calendar } from '../_recurring/Calendar.tsx'
import { Screen } from '../_shell/Screen.tsx'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import { PlanViews } from './PlanViews.tsx'

export const metadata: Metadata = { title: cs.plan.title }

/** Plán: budgets (R-14) and the calendar of recurring payments (R-15, R-16). */
export default function PlanPage({ searchParams }: PageProps<'/plan'>) {
  return (
    <Screen title={cs.plan.title} subtitle={cs.plan.subtitle}>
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
}: Pick<PageProps<'/plan'>, 'searchParams'>) {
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
  if (data.budgeted.length === 0 && data.others.every((c) => c.archived)) {
    return (
      <Card>
        <EmptyState
          icon={<PlanIcon />}
          title={cs.budgets.emptyTitle}
          action={
            <ButtonLink href="/kategorie">{cs.budgets.toCategories}</ButtonLink>
          }
        >
          {cs.budgets.noCategories}
        </EmptyState>
      </Card>
    )
  }
  return <Budgets data={data} period={periodOf(data.month, data.monthStart)} />
}
