import type { Metadata } from 'next'
import { Suspense } from 'react'
import { insightsData, worthOverview } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { Card, EmptyState } from '@/ui/kit/index.ts'
import { ChartsIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { getWords } from '@/ui/use-words.server.ts'
import { Insights } from '../_insights/Insights.tsx'
import { InsightsSkeleton } from '../_insights/InsightsSkeleton.tsx'
import { Screen } from '../_shell/Screen.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.charts.title }
}

export default function ChartsPage() {
  const { t } = useWords()

  return (
    <Screen title={t.charts.title} subtitle={t.charts.subtitle}>
      <Suspense fallback={<InsightsSkeleton />}>
        <Charts />
      </Suspense>
    </Screen>
  )
}

async function Charts() {
  const { t } = await getWords()

  const user = await requireUser()
  const [data, worth] = await Promise.all([
    insightsData(user.id),
    worthOverview(user.id),
  ])
  if (!data.hasAccounts) {
    return (
      <Card>
        <EmptyState icon={<ChartsIcon />} title={t.charts.emptyTitle}>
          {t.charts.emptyBody}
        </EmptyState>
      </Card>
    )
  }
  return <Insights data={data} worth={worth} />
}
