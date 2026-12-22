import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import {
  accountDetail,
  monthValuesData,
  transactionItems,
} from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { dayTotals } from '@/server/money/entries.ts'
import { VALUE_TRACKED } from '@/server/money/types.ts'
import { LineChart } from '@/ui/charts/Chart.tsx'
import { ChartPlaceholder } from '@/ui/charts/ChartPlaceholder.tsx'
import {
  formatMoney,
  formatMonthLong,
  formatMonthName,
  formatMonthShort,
  formatPercent,
} from '@/ui/format.ts'
import {
  Card,
  Money,
  Note,
  Skeleton,
  SkeletonBox,
  SkeletonLine,
  Tag,
} from '@/ui/kit/index.ts'
import { ListIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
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

export const metadata: Metadata = { title: cs.accounts.detailTitle }

type Params = { params: Promise<{ id: string }> }
type Detail = NonNullable<Awaited<ReturnType<typeof accountDetail>>>

export default function AccountPage({ params }: PageProps<'/ucty/[id]'>) {
  return (
    <Screen
      back={{ href: '/ucty', label: cs.accounts.backToList }}
      title={
        <Suspense
          fallback={
            <>
              <span className="sr-only">{cs.accounts.detailTitle}</span>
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
  const { detail } = await load(props)
  return detail?.account.name ?? cs.accounts.detailTitle
}

async function Kind(props: Params) {
  const { detail } = await load(props)
  if (!detail) return null
  const { type, currency, archived } = detail.account
  return (
    <>
      {cs.accounts.types[type]} · {currency}
      {archived && (
        <>
          {' '}
          <Tag>{cs.common.archived}</Tag>
        </>
      )}
    </>
  )
}

async function Edit(props: Params) {
  const { detail } = await load(props)
  if (!detail) return null
  const { account, today } = detail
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
      }}
      otherPictures={detail.otherPictures}
    />
  )
}

async function AccountContent(props: Params) {
  const { user, detail } = await load(props)
  if (!detail) notFound()
  const { account } = detail
  return (
    <div className={styles.columns}>
      <div className={styles.main}>
        <KeyFigure detail={detail} />
        {account.archived && <Note>{cs.accounts.archivedNote}</Note>}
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
  const figure = formatMoney(balance.minor, account.currency)
  const month = balance.carriedFrom ?? balance.month
  return (
    <div>
      <div className={styles.label}>
        {VALUE_TRACKED.has(account.type)
          ? cs.accounts.valueOf(
              month.slice(0, 4) === current.slice(0, 4)
                ? formatMonthName(month)
                : formatMonthLong(month),
            )
          : cs.accounts.balance}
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
        {figure}
      </div>
      <div className={styles.under}>
        {!!changeThisYear?.tenths && (
          <Tag tone={changeThisYear.minor > 0 ? 'done' : 'problem'}>
            {changeThisYear.minor > 0 ? '▲' : '▼'}{' '}
            {cs.accounts.thisYear(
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
  const tracked = VALUE_TRACKED.has(account.type)
  return (
    <div className={styles.chart}>
      {months.length < 2 ? (
        <ChartPlaceholder />
      ) : (
        <LineChart
          label={tracked ? cs.accounts.valueTrend : cs.accounts.balanceTrend}
          labels={months.map((m) => formatMonthShort(m.month))}
          tipLabels={months.map((m) => formatMonthLong(m.month))}
          currency={account.currency}
          height={190}
          series={[
            {
              name: tracked ? cs.accounts.valueName : cs.accounts.balanceName,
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
  return (
    <div className={styles.side}>
      {due && (
        <ValuesReminder
          data={data}
          text={cs.values.missing(formatMonthName(previous))}
        />
      )}
      {tracked && <ReminderSetting account={tracked} />}
      <Card
        icon={<ListIcon />}
        title={cs.values.history}
        action={
          !due && data.accounts.length > 0 ? (
            <MonthValuesButton
              data={data}
              label={cs.values.enterShort}
              month={current}
            />
          ) : undefined
        }
      >
        <ul className={valueStyles.history}>
          {months.toReversed().map(({ month, minor, carried }) => {
            // Still to be entered; any other month without a value keeps the carried one (AC-6).
            const open = carried && tracked?.values[month]?.due
            const hint = open
              ? cs.values.notYet
              : carried
                ? cs.values.carriedMark
                : entered.includes(month)
                  ? null
                  : cs.values.opening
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
  const items = await transactionItems(userId, { accountId: account.id })
  return (
    <Card icon={<ListIcon />} title={cs.accounts.transactionsTitle}>
      {items.length === 0 ? (
        <Note>{cs.accounts.noTransactions}</Note>
      ) : (
        <TransactionList
          label={cs.accounts.transactionsTitle}
          items={items}
          totals={dayTotals(items, account.id, display)}
          today={today}
          accountId={account.id}
        />
      )}
    </Card>
  )
}
