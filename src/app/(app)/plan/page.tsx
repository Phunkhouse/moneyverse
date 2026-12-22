import type { Metadata } from 'next'
import { Suspense } from 'react'
import { budgetsOverview } from '@/app/_lib/money.ts'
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
import { Screen } from '../_shell/Screen.tsx'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'

export const metadata: Metadata = { title: cs.plan.title }

/** Plán: budgets (R-14). The payment calendar joins it with R-15. */
export default function PlanPage() {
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
        <PlanData />
      </Suspense>
    </Screen>
  )
}

async function PlanData() {
  const user = await requireUser()
  const data = await budgetsOverview(user.id)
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
