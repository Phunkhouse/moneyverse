import type { Metadata } from 'next'
import { getWords } from '@/ui/use-words.server.ts'
import { Suspense } from 'react'
import {
  budgetsOverview,
  forecastsOverview,
  hasForecasts,
  recurringOverview,
} from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { ChartsIcon, PlanIcon } from '@/ui/kit/icons.tsx'
import {
  ButtonLink,
  Card,
  EmptyState,
  Skeleton,
  SkeletonBox,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { Budgets } from '../_budgets/Budgets.tsx'
import { BudgetsSkeleton } from '../_budgets/BudgetsSkeleton.tsx'
import { Forecasts } from '../_forecasts/Forecasts.tsx'
import { ForecastsSkeleton } from '../_forecasts/ForecastsSkeleton.tsx'
import { Calendar } from '../_recurring/Calendar.tsx'
import { CalendarSkeleton } from '../_recurring/CalendarSkeleton.tsx'
import { Screen } from '../_shell/Screen.tsx'
import styles from './plan.module.scss'
import { PlanSwitch, PlanViews } from './PlanViews.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.plan.title }
}

/** Plán: budgets (R-14), the calendar of recurring payments (R-15, R-16) and forecasts (R-36). */
export default function PlanPage() {
  const { t } = useWords()

  return (
    <Screen title={t.plan.title} subtitle={t.plan.subtitle}>
      {/* Which view it is, the page itself does not know: only the address of a request says it. */}
      <Suspense
        fallback={
          <Skeleton className={styles.views}>
            <SkeletonBox shape="button" width={178} height={52} />
            <BudgetsSkeleton />
          </Skeleton>
        }
      >
        <PlanViews
          switcher={
            <Suspense fallback={<PlanSwitch />}>
              <SwitchData />
            </Suspense>
          }
          budgets={
            <Suspense
              fallback={
                <Skeleton>
                  <BudgetsSkeleton />
                </Skeleton>
              }
            >
              <BudgetsData />
            </Suspense>
          }
          calendar={
            <Suspense
              fallback={
                <Skeleton>
                  <CalendarSkeleton />
                </Skeleton>
              }
            >
              <CalendarData />
            </Suspense>
          }
          forecasts={
            <Suspense
              fallback={
                <Skeleton>
                  <ForecastsSkeleton />
                </Skeleton>
              }
            >
              <ForecastsData />
            </Suspense>
          }
        />
      </Suspense>
    </Screen>
  )
}

async function BudgetsData() {
  const user = await requireUser()
  return <BudgetsView data={await budgetsOverview(user.id)} />
}

async function CalendarData() {
  const user = await requireUser()
  return <Calendar data={await recurringOverview(user.id)} />
}

async function SwitchData() {
  const user = await requireUser()
  return <PlanSwitch forecasts={await hasForecasts(user.id)} />
}

async function ForecastsData() {
  const user = await requireUser()
  return <ForecastsView data={await forecastsOverview(user.id)} />
}

function ForecastsView({
  data,
}: {
  data: Awaited<ReturnType<typeof forecastsOverview>>
}) {
  const { t } = useWords()

  if (data.forecasts.length === 0)
    return (
      <Card>
        <EmptyState icon={<ChartsIcon />} title={t.forecasts.emptyTitle}>
          {t.forecasts.empty}
        </EmptyState>
      </Card>
    )
  return <Forecasts data={data} />
}

function BudgetsView({
  data,
}: {
  data: Awaited<ReturnType<typeof budgetsOverview>>
}) {
  const { t } = useWords()

  if (data.budgeted.length === 0 && data.choices.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<PlanIcon />}
          title={t.budgets.emptyTitle}
          action={
            <ButtonLink href="/categories">{t.budgets.toCategories}</ButtonLink>
          }
        >
          {t.budgets.noCategories}
        </EmptyState>
      </Card>
    )
  }
  return <Budgets data={data} />
}
