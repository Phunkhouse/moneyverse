import type { Metadata } from 'next'
import { Suspense } from 'react'
import { displayOf, settingsOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { todayInPrague } from '@/ui/format.ts'
import { ForwardIcon } from '@/ui/kit/icons.tsx'
import { Card, Row, RowList, Skeleton, SkeletonLine } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import { CurrencySetting } from '../_currency/CurrencySetting.tsx'
import { MonthStartSetting } from '../_month/MonthStartSetting.tsx'
import { Screen } from '../_shell/Screen.tsx'
import { SignOutButton } from '../_shell/SignOutButton.tsx'
import { ThemeSwitch } from '../_shell/ThemeSwitch.tsx'
import styles from './settings.module.scss'

export const metadata: Metadata = { title: cs.settings.title }

const links = [
  {
    href: '/kategorie',
    title: cs.categories.title,
    meta: cs.settings.categories,
  },
  { href: '/data', title: cs.data.title, meta: cs.settings.data },
]

export default function SettingsPage() {
  return (
    <Screen
      gear={false}
      title={cs.settings.title}
      back={{ href: '/', label: cs.settings.back, phoneOnly: true }}
    >
      <div className={styles.cards}>
        <Card title={cs.settings.display}>
          <div className={styles.stack}>
            <div>
              <p className={styles.label}>{cs.theme.label}</p>
              <ThemeSwitch />
            </div>
            <div>
              <p className={styles.label}>{cs.settings.currency}</p>
              <Suspense fallback={<Loading />}>
                <CurrencyChoice />
              </Suspense>
            </div>
            <Suspense fallback={<Loading />}>
              <MonthStartRow />
            </Suspense>
          </div>
        </Card>
        <Card title={cs.settings.manage}>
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
        <Card title={cs.settings.account}>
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
          ? cs.settings.currencyHint
          : cs.settings.currencyNoRate}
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
  const user = await requireUser()
  return (
    <div className={styles.account}>
      <p className={styles.muted}>{cs.settings.signedInAs(user.name)}</p>
      <SignOutButton />
    </div>
  )
}
