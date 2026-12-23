import type { Metadata } from 'next'
import { Suspense } from 'react'
import { displayOf, settingsOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { todayInPrague } from '@/ui/format.ts'
import { ForwardIcon } from '@/ui/kit/icons.tsx'
import { Card, Row, RowList, Skeleton, SkeletonLine } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { getWords } from '@/ui/use-words.server.ts'
import { CurrencySetting } from '../_currency/CurrencySetting.tsx'
import { LanguageSetting } from '../_language/LanguageSetting.tsx'
import { MonthStartSetting } from '../_month/MonthStartSetting.tsx'
import { Screen } from '../_shell/Screen.tsx'
import { SignOutButton } from '../_shell/SignOutButton.tsx'
import { ThemeSwitch } from '../_shell/ThemeSwitch.tsx'
import styles from './settings.module.scss'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.settings.title }
}

export default function SettingsPage() {
  const { t } = useWords()
  const links = [
    {
      href: '/categories',
      title: t.categories.title,
      meta: t.settings.categories,
    },
    { href: '/data', title: t.data.title, meta: t.settings.data },
  ]

  return (
    <Screen
      gear={false}
      title={t.settings.title}
      back={{ href: '/', label: t.settings.back, phoneOnly: true }}
    >
      <div className={styles.cards}>
        <Card title={t.settings.display}>
          <div className={styles.stack}>
            <div>
              <p className={styles.label}>{t.theme.label}</p>
              <ThemeSwitch />
            </div>
            <div>
              <p className={styles.label}>{t.settings.language}</p>
              <LanguageSetting />
            </div>
            <div>
              <p className={styles.label}>{t.settings.currency}</p>
              <Suspense fallback={<Loading />}>
                <CurrencyChoice />
              </Suspense>
            </div>
            <Suspense fallback={<Loading />}>
              <MonthStartRow />
            </Suspense>
          </div>
        </Card>
        <Card title={t.settings.manage}>
          <RowList>
            {links.map((link) => (
              <li key={link.href}>
                <Row
                  href={link.href}
                  title={link.title}
                  meta={link.meta}
                  trail={
                    <span className={styles.forward}>
                      <ForwardIcon />
                    </span>
                  }
                />
              </li>
            ))}
          </RowList>
        </Card>
        <Card title={t.settings.account}>
          <Suspense fallback={<Loading />}>
            <Account />
          </Suspense>
        </Card>
      </div>
    </Screen>
  )
}

const Loading = () => (
  <Skeleton>
    <SkeletonLine width={176} />
  </Skeleton>
)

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
      <p className={`${styles.muted} ${styles.hint}`}>
        {display.currency === displayCurrency
          ? t.settings.currencyHint
          : t.settings.currencyNoRate}
      </p>
    </>
  )
}

async function MonthStartRow() {
  const user = await requireUser()
  const { monthStart } = await settingsOf(user.id)
  return <MonthStartSetting monthStart={monthStart} today={todayInPrague()} />
}

async function Account() {
  const { t } = await getWords()

  const user = await requireUser()
  return (
    <div className={styles.account}>
      <p className={styles.muted}>{t.settings.signedInAs(user.name)}</p>
      <SignOutButton />
    </div>
  )
}
