import { connection } from 'next/server'
import { Suspense } from 'react'
import { ButtonLink } from '@/ui/kit/index.ts'
import { ListIcon } from '@/ui/kit/icons.tsx'
import { formatDayLong, todayInPrague } from '@/ui/format.ts'
import { cs } from '@/ui/messages.ts'
import { Overview } from './_overview/Overview.tsx'
import { OverviewSkeleton } from './_overview/OverviewSkeleton.tsx'
import { Screen } from './_shell/Screen.tsx'

export default function OverviewPage() {
  return (
    <Screen
      home
      title={cs.overview.title}
      actions={
        <ButtonLink href="/transakce" label={cs.transactions.all}>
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
  // The date is per request, not baked into the static shell.
  await connection()
  return <>{formatDayLong(todayInPrague())}</>
}
