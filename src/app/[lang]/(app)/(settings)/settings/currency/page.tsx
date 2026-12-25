import type { Metadata } from 'next'
import { Suspense } from 'react'
import { displayOf, settingsOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { useWords } from '#words'
import { getWords } from '@/ui/use-words.server.ts'
import { Note, Skeleton, SkeletonBox } from '@/ui/kit/index.ts'
import { CurrencySetting } from '../../../_currency/CurrencySetting.tsx'
import { SettingScreen } from '../../_parts/SettingScreen.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.settings.currency }
}

export default function CurrencyPage() {
  const { t } = useWords()
  return (
    <SettingScreen title={t.settings.currency} intro={t.settings.currencyIntro}>
      <Suspense
        fallback={
          <Skeleton>
            <SkeletonBox height={176} />
          </Skeleton>
        }
      >
        <CurrencyChoice />
      </Suspense>
    </SettingScreen>
  )
}

async function CurrencyChoice() {
  const { t } = await getWords()
  const user = await requireUser()
  const [{ displayCurrency }, display] = await Promise.all([
    settingsOf(user.id),
    displayOf(user.id),
  ])
  return (
    <>
      <CurrencySetting currency={displayCurrency} />
      {display.currency !== displayCurrency && (
        <Note>{t.settings.currencyNoRate}</Note>
      )}
    </>
  )
}
