import { connection } from 'next/server'
import { Suspense } from 'react'
import { ButtonLink } from '@/ui/kit/index.ts'
import { ListIcon } from '@/ui/kit/icons.tsx'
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
      home
      title={t.overview.title}
      actions={
        <ButtonLink href="/transactions" label={t.transactions.all}>
          <ListIcon />
        </ButtonLink>
      }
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
