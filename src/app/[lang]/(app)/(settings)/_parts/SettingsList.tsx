import { Suspense, type CSSProperties, type ReactNode } from 'react'
import { categoriesOf, settingsOf } from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import {
  Card,
  Skeleton,
  SkeletonBox,
  SkeletonLine,
  SpotIcon,
} from '@/ui/kit/index.ts'
import { getWords } from '@/ui/use-words.server.ts'
import { useWords } from '#words'
import { SignOutButton } from '../../_shell/SignOutButton.tsx'
import { HideNumbers } from '../../_hiding/HideNumbers.tsx'
import { AppearanceName } from '../../_theme/AppearanceSetting.tsx'
import { monthStartName } from '../../_month/name.ts'
import { SettingIcon } from './SettingIcon.tsx'
import { SettingsLink } from './SettingsLink.tsx'
import { Version } from './Version.tsx'
import styles from './settings.module.scss'

/** Every setting with what it is set to, with signing out and the app's version under them. */
export function SettingsList() {
  const { t, language } = useWords()

  return (
    <>
      <nav aria-label={t.settings.title} className={styles.groups}>
        <Group title={t.settings.look}>
          <SettingsLink
            href="/settings/appearance"
            icon="moon"
            tint="slate"
            title={t.theme.label}
            value={<AppearanceName />}
          />
          <SettingsLink
            href="/settings/language"
            icon="speech"
            tint="sage"
            title={t.settings.language}
            value={t.settings.languages[language]}
          />
          {/* Set right here, so that it is quick to reach before showing the app to someone. */}
          <li
            className={styles.toggle}
            style={{ '--tint': 'var(--plum)' } as CSSProperties}
          >
            <SettingIcon name="hidden" />
            <HideNumbers className={styles.switch} />
          </li>
        </Group>
        <Group title={t.settings.money}>
          <SettingsLink
            href="/settings/currency"
            icon="cash"
            tint="ochre"
            title={t.settings.currency}
            value={
              <Later width={52}>
                <CurrencyName />
              </Later>
            }
          />
          <SettingsLink
            href="/settings/month"
            icon="calendar"
            tint="terra"
            title={t.month.title}
            value={
              <Later width={84}>
                <MonthName />
              </Later>
            }
          />
        </Group>
        <Group title={t.settings.manage}>
          <SettingsLink
            href="/categories"
            icon="label"
            tint="plum"
            title={t.categories.title}
            value={
              <Suspense
                fallback={
                  <Skeleton announce={false} className={styles.iconShapes}>
                    {[0, 1, 2].map((icon) => (
                      <SkeletonBox
                        key={icon}
                        shape="round"
                        width={17}
                        height={17}
                      />
                    ))}
                  </Skeleton>
                }
              >
                <SomeCategories />
              </Suspense>
            }
          />
          <SettingsLink
            href="/data"
            icon="file"
            tint="rose"
            title={t.data.title}
          />
          <SettingsLink
            href="/settings/devices"
            icon="devices"
            tint="teal"
            title={t.devices.title}
          />
        </Group>
      </nav>
      <section aria-label={t.settings.account} className={styles.account}>
        <Suspense
          fallback={
            <Skeleton announce={false} className={styles.accountShape}>
              <SkeletonBox shape="round" width={44} height={44} />
              <div>
                <SkeletonLine width={112} />
                <SkeletonLine width={64} />
              </div>
            </Skeleton>
          }
        >
          <Account />
        </Suspense>
        <SignOutButton />
      </section>
      <Version />
    </>
  )
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card title={title} className={styles.group}>
    <ul>{children}</ul>
  </Card>
)

/** A value still loading. Quiet: the page beside the list says that it loads. */
const Later = ({ width, children }: { width: number; children: ReactNode }) => (
  <Suspense
    fallback={
      <Skeleton announce={false}>
        <SkeletonLine width={width} />
      </Skeleton>
    }
  >
    {children}
  </Suspense>
)

async function CurrencyName() {
  const { t } = await getWords()
  const user = await requireUser()
  const { displayCurrency } = await settingsOf(user.id)
  return t.settings.currencies[displayCurrency]
}

async function MonthName() {
  const { t } = await getWords()
  const user = await requireUser()
  const { monthStart } = await settingsOf(user.id)
  return monthStartName(t, monthStart)
}

/** The first three categories' icons, as a glimpse of what is inside. */
async function SomeCategories() {
  const { compareNames } = await getWords()
  const user = await requireUser()
  const categories = await categoriesOf(user.id)
  return (
    <span className={styles.icons}>
      {categories
        .filter((c) => c.kind === 'expense' && !c.parentId && !c.archived)
        .sort((a, b) => compareNames(a.name, b.name))
        .slice(0, 3)
        .map((c) => (
          <SpotIcon key={c.id} name={c.icon} tint={c.color} />
        ))}
    </span>
  )
}

async function Account() {
  const { t } = await getWords()
  const user = await requireUser()
  return (
    <>
      <span className={styles.initial} aria-hidden="true">
        {[...user.name.trim()][0]?.toLocaleUpperCase()}
      </span>
      <p>
        {user.name}
        <span>{t.settings.signedIn}</span>
      </p>
    </>
  )
}
