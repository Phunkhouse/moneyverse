import { connection } from 'next/server'
import { Suspense } from 'react'
import { todayInPrague } from '@/ui/format.ts'
import { useWords } from '#words'
import { getWords } from '@/ui/use-words.server.ts'
import { Overview } from './_overview/Overview.tsx'
import { OverviewSkeleton } from './_overview/OverviewSkeleton.tsx'
import { Screen } from './_shell/Screen.tsx'

export default function OverviewPage() {
  const { t } = useWords()

  return (
    <Screen
      title={t.overview.title}
      subtitle={
        <Suspense fallback={<span>&nbsp;</span>}>
          <Today />
        </Suspense>
      }
    >
      <Suspense fallback={<OverviewSkeleton />}>
        <Overview />
      </Suspense>
    </Screen>
  )
}

async function Today() {
  const { formatDayLong } = await getWords()

  // The date is per request, not baked into the static shell.
  await connection()
  return <>{formatDayLong(todayInPrague())}</>
}
