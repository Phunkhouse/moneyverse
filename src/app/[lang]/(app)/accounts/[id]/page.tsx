import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { getDb } from '@/app/_lib/db.ts'
import {
  accountDetail,
  monthValuesData,
  transactionItems,
} from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { deletionOf } from '@/server/money/delete-account.ts'
import { dayTotals } from '@/server/money/entries.ts'
import { VALUE_TRACKED } from '@/server/money/types.ts'
import { LineChart } from '@/ui/charts/Chart.tsx'
import { ChartPlaceholder } from '@/ui/charts/ChartPlaceholder.tsx'

import {
  Card,
  Figure,
  Money,
  Note,
  Skeleton,
  SkeletonBox,
  SkeletonLine,
  Tag,
} from '@/ui/kit/index.ts'
import { ListIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { getWords } from '@/ui/use-words.server.ts'
import { TransactionList } from '../../_quickadd/TransactionList.tsx'
import { Screen } from '../../_shell/Screen.tsx'
import { MonthValuesButton } from '../../_values/MonthValues.tsx'
import { ReminderSetting } from '../../_values/ReminderSetting.tsx'
import { ValuesReminder } from '../../_values/ValuesReminder.tsx'
import valueStyles from '../../_values/values.module.scss'
import { AccountSkeleton } from '../AccountSkeletons.tsx'
import { openingForForm } from '../view.ts'
import styles from './account.module.scss'
import { AccountActions } from './AccountActions.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.accounts.detailTitle }
}

type Params = { params: Promise<{ id: string }> }
type Detail = NonNullable<Awaited<ReturnType<typeof accountDetail>>>

export default function AccountPage({
  params,
}: PageProps<'/[lang]/accounts/[id]'>) {
  const { t } = useWords()

  return (
    <Screen
      back={{ href: '/accounts', label: t.accounts.backToList }}
      title={
        <Suspense
          fallback={
            <>
              <span className="sr-only">{t.accounts.detailTitle}</span>
              <SkeletonLine width={144} />
            </>
          }
        >
          <Name params={params} />
        </Suspense>
      }
      subtitle={
        <Suspense
          fallback={
            <Skeleton announce={false}>
              <SkeletonLine width={96} />
            </Skeleton>
          }
        >
          <Kind params={params} />
        </Suspense>
      }
      actions={
        <Suspense
          fallback={
            <Skeleton announce={false}>
              <SkeletonBox width={44} height={44} className={styles.round} />
            </Skeleton>
          }
        >
          <Edit params={params} />
        </Suspense>
      }
    >
      <Suspense fallback={<AccountSkeleton />}>
        <AccountContent params={params} />
      </Suspense>
    </Screen>
  )
}

/** Only the signed-in user's rows are loaded, once for the header and the content together. */
async function load({ params }: Params) {
  const user = await requireUser()
  const { id } = await params
  return { user, detail: await accountDetail(user.id, id) }
}

async function Name(props: Params) {
  const { t } = await getWords()

  const { detail } = await load(props)
  return detail?.account.name ?? t.accounts.detailTitle
}

async function Kind(props: Params) {
  const { t } = await getWords()

  const { detail } = await load(props)
  if (!detail) return null
  const { type, currency, archived } = detail.account
  return (
    <>
      {t.accounts.types[type]} · {currency}
      {archived && (
        <>
          {' '}
          <Tag>{t.common.archived}</Tag>
        </>
      )}
    </>
  )
}

async function Edit(props: Params) {
  const { user, detail } = await load(props)
  if (!detail) return null
  const { account, today } = detail
  const deletion = account.archived
    ? await deletionOf(getDb(), user.id, account.id)
    : null
  return (
    <AccountActions
      today={today}
      account={{
        id: account.id,
        name: account.name,
        type: account.type,
        currency: account.currency,
        opening: openingForForm(account.type, account.openingBalanceMinor),
        openedOn: account.openedOn,
        icon: account.icon,
        color: account.color,
        archived: account.archived,
        picture: account.picture,
        pictureWebsite: account.pictureWebsite,
        everyday: account.everyday,
      }}
      otherPictures={detail.otherPictures}
      deletion={deletion}
      leaving={
        account.archived || detail.includeArchived ? 0 : detail.balance.minor
      }
    />
  )
}

async function AccountContent(props: Params) {
  const { t } = await getWords()

  const { user, detail } = await load(props)
  if (!detail) notFound()
  const { account } = detail
  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <KeyFigure detail={detail} />
        {account.archived && (
          <Note>
            {detail.includeArchived
              ? t.accounts.archivedCounted
              : t.accounts.archivedNote}
          </Note>
        )}
        <Trend detail={detail} />
      </div>
      {VALUE_TRACKED.has(account.type) ? (
        <Values userId={user.id} detail={detail} />
      ) : (
        <Transactions userId={user.id} detail={detail} />
      )}
    </div>
  )
}

/** The balance, its change this year (R-28) and, for an account in another currency, its value in the one shown. */
function KeyFigure({
  detail: { account, balance, converted, changeThisYear, month: current },
}: {
  detail: Detail
}) {
  const { formatMoney, t, formatMonthName, formatMonthLong, formatPercent } =
    useWords()

  const figure = formatMoney(balance.minor, account.currency)
  const month = balance.carriedFrom ?? balance.month
  return (
    <div>
      <div className={styles.label}>
        {VALUE_TRACKED.has(account.type)
          ? t.accounts.valueOf(
              month.slice(0, 4) === current.slice(0, 4)
                ? formatMonthName(month)
                : formatMonthLong(month),
            )
          : t.accounts.balance}
      </div>
      <div
        className={[
          styles.figure,
          figure.length > 14 && styles.long,
          balance.minor < 0 && styles.debt,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <Figure text={figure} />
      </div>
      <div className={styles.under}>
        {!!changeThisYear?.tenths && (
          <Tag tone={changeThisYear.minor > 0 ? 'done' : 'problem'}>
            {changeThisYear.minor > 0 ? '▲' : '▼'}{' '}
            {t.accounts.thisYear(
              `${formatMoney(Math.abs(changeThisYear.minor), account.currency, { decimals: 'never' })} · ${formatPercent(Math.abs(changeThisYear.tenths) / 1000)}`,
            )}
          </Tag>
        )}
        {converted && (
          <span>
            ≈ <Money {...converted} />
          </span>
        )}
      </div>
    </div>
  )
}

/** Month-end balances of the last 12 months, in the account's currency (AC-7). */
function Trend({ detail: { account, months } }: { detail: Detail }) {
  const { t, formatMonthShort, formatMonthLong } = useWords()

  const tracked = VALUE_TRACKED.has(account.type)
  return (
    <div className={styles.chart}>
      {months.length < 2 ? (
        <ChartPlaceholder />
      ) : (
        <LineChart
          label={tracked ? t.accounts.valueTrend : t.accounts.balanceTrend}
          labels={months.map((m) => formatMonthShort(m.month))}
          tipLabels={months.map((m) => formatMonthLong(m.month))}
          currency={account.currency}
          height={190}
          series={[
            {
              name: tracked ? t.accounts.valueName : t.accounts.balanceName,
              color: 'var(--ink)',
              values: months.map((m) => m.minor),
              area: `var(--${account.color})`,
            },
          ]}
        />
      )}
    </div>
  )
}

/** The monthly values, newest first, and a reminder while last month's is due (W-5, R-9). */
async function Values({ userId, detail }: { userId: string; detail: Detail }) {
  const { t, formatMonthName } = await getWords()

  const { account, months, entered } = detail
  const all = await monthValuesData(userId)
  // Archived accounts are not in it, because they take no new values.
  const data = {
    ...all,
    accounts: all.accounts.filter((a) => a.id === account.id),
  }
  const [previous, current] = data.months
  const tracked = data.accounts.at(0)
  const due = tracked?.due ?? false
  const reminding = due && !data.reminderClosed
  return (
    <div className={styles.side}>
      {reminding && (
        <ValuesReminder
          data={data}
          text={t.values.missing(formatMonthName(previous))}
        />
      )}
      {tracked && <ReminderSetting account={tracked} />}
      <Card
        icon={<ListIcon />}
        title={t.values.history}
        action={
          !reminding && data.accounts.length > 0 ? (
            <MonthValuesButton
              data={data}
              label={t.values.enterShort}
              month={due ? previous : current}
            />
          ) : undefined
        }
      >
        <ul className={valueStyles.history}>
          {months.toReversed().map(({ month, minor, carried }) => {
            // Still to be entered; any other month without a value keeps the carried one (AC-6).
            const open = carried && tracked?.values[month]?.due
            const hint = open
              ? t.values.notYet
              : carried
                ? t.values.carriedMark
                : entered.includes(month)
                  ? null
                  : t.values.opening
            return (
              <li key={month}>
                <span>
                  {formatMonthName(month)}
                  {hint && (
                    <span className={open ? valueStyles.open : undefined}>
                      {' '}
                      {hint}
                    </span>
                  )}
                </span>
                {open ? (
                  <span>—</span>
                ) : (
                  <Money minor={minor} currency={account.currency} />
                )}
              </li>
            )
          })}
        </ul>
      </Card>
    </div>
  )
}

async function Transactions({
  userId,
  detail: { account, today, display },
}: {
  userId: string
  detail: Detail
}) {
  const { t } = await getWords()

  const items = await transactionItems(userId, { accountId: account.id })
  return (
    <Card icon={<ListIcon />} title={t.accounts.transactionsTitle}>
      {items.length === 0 ? (
        <Note>{t.accounts.noTransactions}</Note>
      ) : (
        <TransactionList
          label={t.accounts.transactionsTitle}
          items={items}
          totals={dayTotals(items, account.id, display)}
          today={today}
          accountId={account.id}
        />
      )}
    </Card>
  )
}
