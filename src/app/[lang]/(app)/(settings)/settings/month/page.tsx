import type { Metadata } from 'next'
import { Suspense } from 'react'
import { settingsOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { useWords } from '#words'
import { todayInPrague } from '@/ui/format.ts'
import { getWords } from '@/ui/use-words.server.ts'
import { Skeleton, SkeletonBox } from '@/ui/kit/index.ts'
import { MonthSetting } from '../../../_month/MonthSetting.tsx'
import { SettingScreen } from '../../_parts/SettingScreen.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.month.title }
}

export default function MonthPage() {
  const { t } = useWords()
  return (
    <SettingScreen title={t.month.title} intro={t.month.intro}>
      <Suspense
        fallback={
          <Skeleton>
            <SkeletonBox height={156} />
          </Skeleton>
        }
      >
        <MonthChoice />
      </Suspense>
    </SettingScreen>
  )
}

async function MonthChoice() {
  const user = await requireUser()
  const { monthStart } = await settingsOf(user.id)
  return <MonthSetting monthStart={monthStart} today={todayInPrague()} />
}
