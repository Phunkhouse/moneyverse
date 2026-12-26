import type { Metadata } from 'next'
import { Suspense } from 'react'
import {
  accountsOverview,
  groupDaysOverview,
  monthValuesData,
  recurringOverview,
  picturesOf,
} from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { GROUP_DAYS, type DayBalance } from '@/server/money/by-day.ts'
import { countedAccounts } from '@/server/money/reports.ts'
import { nextValueMonth } from '@/server/money/reminders.ts'
import type { Currency, ValueReminder } from '@/server/money/types.ts'
import { Donut } from '@/ui/charts/Donut.tsx'
import {
  AccountMark,
  Banner,
  Card,
  Disclosure,
  EmptyState,
  Figure,
  Money,
  Row,
  RowList,
  Skeleton,
  SkeletonBox,
  SkeletonLine,
} from '@/ui/kit/index.ts'
import { AccountsIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import type { Words } from '@/ui/words.ts'
import { getWords } from '@/ui/use-words.server.ts'
import { IncludeArchived } from '../_archived/IncludeArchived.tsx'
import { BalanceLine } from '../_days/BalanceLine.tsx'
import { monthlyArrivals } from '../_recurring/next-up.ts'
import { Screen } from '../_shell/Screen.tsx'
import { orderedAccount } from '../_order/account.ts'
import { ChangeOrder } from '../_order/ChangeOrder.tsx'
import { MonthValuesButton } from '../_values/MonthValues.tsx'
import { ValuesReminder } from '../_values/ValuesReminder.tsx'
import valueStyles from '../_values/values.module.scss'
import styles from './accounts.module.scss'
import { AccountsSkeleton } from './AccountSkeletons.tsx'
import { AddAccount } from './AddAccount.tsx'
import { accountGroups, monthsAsDays } from './groups.ts'
import { accountTotals } from './totals.ts'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.accounts.title }
}

export default function AccountsPage() {
  const { t } = useWords()

  return (
    <Screen
      title={t.accounts.title}
      subtitle={
        <Suspense
          fallback={
            <Skeleton announce={false}>
              <SkeletonLine width={136} />
            </Skeleton>
          }
        >
          <Summary />
        </Suspense>
      }
      actions={
        <Suspense
          fallback={
            <Skeleton announce={false}>
              <SkeletonBox shape="button" className={styles.addShape} />
            </Skeleton>
          }
        >
          <HeaderAdd />
        </Suspense>
      }
    >
      <Suspense fallback={<AccountsSkeleton />}>
        <Accounts />
      </Suspense>
    </Screen>
  )
}

type Item = Awaited<ReturnType<typeof accountsOverview>>['items'][number]
type Group = ReturnType<typeof accountGroups<Item>>[number]

/** "8 účtů · CZK, EUR, USD", of the active accounts. */
async function Summary() {
  const { t } = await getWords()

  const user = await requireUser()
  const { items } = await accountsOverview(user.id)
  const active = items.filter((i) => !i.account.archived)
  if (active.length === 0) return null
  const currencies = [...new Set(active.map((i) => i.account.currency))].sort()
  return t.accounts.summary(active.length, currencies)
}

/** Without accounts, the empty state has the button instead. */
async function HeaderAdd() {
  const user = await requireUser()
  const { items, today } = await accountsOverview(user.id)
  return items.length > 0 ? (
    <AddAccount today={today} otherPictures={picturesOf(items)} inHeader />
  ) : null
}

async function Accounts() {
  const { t } = await getWords()

  const user = await requireUser()
  const [
    { items, today, month, monthEnd, display, includeArchived },
    values,
    recurring,
    byDay,
  ] = await Promise.all([
    accountsOverview(user.id),
    monthValuesData(user.id),
    recurringOverview(user.id),
    groupDaysOverview(user.id),
  ])
  if (items.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<AccountsIcon />}
          title={t.accounts.emptyTitle}
          action={<AddAccount today={today} />}
        >
          {t.accounts.emptyBody}
        </EmptyState>
      </Card>
    )
  }
  const archived = items.filter((i) => i.account.archived)
  const show = (czkMinor: number, inMonth = month) =>
    display.inMonth(czkMinor, inMonth)
  const { currency } = display
  const counted = countedAccounts(items, includeArchived)
  const totals = accountTotals(counted, monthEnd, show)
  const groups = accountGroups(counted, show)
  const due = values.dueCount > 0 && !values.reminderClosed
  /** Where there is an order to change: a group with at least two accounts. */
  const ordered = groups.filter((group) => group.items.length > 1)
  const arriving = monthlyArrivals(recurring.payments)
  return (
    <>
      {totals.missingRate && (
        <Banner tone="attention">{t.money.missingRate}</Banner>
      )}
      <div className={styles.columns}>
        <NetWorth
          totals={totals}
          groups={groups}
          currency={currency}
          estimated={totals.estimated || display.estimatedIn(month)}
        />
        {due && <ValuesReminder data={values} />}
        {groups
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <GroupCard
              key={group.key}
              group={group}
              days={byDay[group.key]}
              currency={currency}
              month={month}
              arriving={arriving}
            />
          ))}
      </div>
      {ordered.length > 0 && (
        <div className={styles.reorder}>
          <ChangeOrder
            list="accounts"
            sections={ordered.map((group) => ({
              title: t.accounts.groups[group.key],
              accounts: group.items.map((i) => orderedAccount(i)),
            }))}
          />
        </div>
      )}
      {!due && values.accounts.length > 0 && (
        <Card>
          <div className={valueStyles.cta}>
            <div>
              <b>{t.values.cardTitle}</b>
              <p className={styles.muted}>{t.values.cardBody}</p>
            </div>
            <MonthValuesButton data={values} />
          </div>
        </Card>
      )}
      {archived.length > 0 && (
        <Card>
          <Disclosure title={t.common.archived} count={archived.length}>
            <RowList>
              {archived.map((item) => (
                <AccountRow key={item.account.id} item={item} month={month} />
              ))}
            </RowList>
          </Disclosure>
          <div className={styles.include}>
            <IncludeArchived included={includeArchived} />
          </div>
        </Card>
      )}
    </>
  )
}

/** "11 %"; a share too small to round up to one is "< 1 %", never nothing. */
function shareText({ t, formatPercent }: Words, share: number) {
  return share > 0 && share < 0.005
    ? t.accounts.lessThan(formatPercent(0.01, { digits: 0 }))
    : formatPercent(share, { digits: 0 })
}

function NetWorth({
  totals: { netWorth, assets, debts },
  groups,
  currency,
  estimated,
}: {
  totals: ReturnType<typeof accountTotals>
  groups: Group[]
  currency: Currency
  estimated: boolean
}) {
  const words = useWords()
  const { t, formatMoney, formatCompact } = words

  const shares = groups.filter((g) => g.share > 0)
  return (
    <Card hero>
      <h2 className={styles.eyebrow}>{t.accounts.netWorth}</h2>
      <div className={`${styles.worth} ${netWorth < 0 ? styles.down : ''}`}>
        <Figure text={formatMoney(netWorth, currency, { decimals: 'never' })} />
      </div>
      <dl className={styles.sides}>
        <div>
          <dt>{t.accounts.assets}</dt>
          <dd>
            <Money minor={assets} currency={currency} estimated={estimated} />
          </dd>
        </div>
        <div>
          <dt>{t.accounts.debts}</dt>
          <dd>
            <Money
              minor={debts}
              currency={currency}
              tone="debt"
              estimated={estimated}
            />
          </dd>
        </div>
      </dl>
      {shares.length > 0 && (
        <div className={styles.composition}>
          <Donut
            parts={shares}
            label={t.accounts.assets}
            value={formatCompact(assets, currency)}
          />
          <ul>
            {shares.map((group) => (
              <li key={group.key}>
                <Dot tint={group.tint} />
                <span>{t.accounts.groups[group.key]}</span>
                <b>{shareText(words, group.share)}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

function Dot({ tint }: { tint: Group['tint'] }) {
  return <i className={styles.dot} style={{ background: `var(--${tint})` }} />
}

function GroupCard({
  group,
  days,
  currency,
  month,
  arriving,
}: {
  group: Group
  /** Where its accounts have a balance for each day; the others go by month. */
  days?: DayBalance[]
  currency: Currency
  month: string
  arriving: Map<string, number>
}) {
  const words = useWords()
  const { t } = words
  const months = monthsAsDays(group.trend)

  return (
    <Card tint={group.tint} className={styles.group}>
      <div className={styles.groupHead}>
        <h2>
          <Dot tint={group.tint} />
          {t.accounts.groups[group.key]}
        </h2>
        {group.share > 0 && (
          <span>{t.accounts.ofAssets(shareText(words, group.share))}</span>
        )}
      </div>
      <div className={styles.groupTotal}>
        <Money figure minor={group.total} currency={currency} tone="debt" />
      </div>
      {group.archived > 0 && (
        <p className={styles.muted}>
          {t.accounts.withArchived(group.archived)}
        </p>
      )}
      <div className={styles.trend}>
        {days
          ? days.length > 0 && (
              <BalanceLine
                days={days}
                count={GROUP_DAYS}
                currency={currency}
                tint={group.tint}
                whole
              />
            )
          : months.length > 1 && (
              <BalanceLine
                days={months}
                count={months.length}
                currency={currency}
                tint={group.tint}
                byMonth
                whole
              />
            )}
      </div>
      <RowList tinted>
        {group.items.map((item) => (
          <AccountRow
            key={item.account.id}
            item={item}
            month={month}
            arriving={arriving.get(item.account.id)}
            raised
          />
        ))}
      </RowList>
    </Card>
  )
}

/** Where an investment's carried value comes from, marked once last month's is due (R-9). */
function CarriedFrom({
  month,
  current,
  reminder,
}: {
  month: string
  current: string
  reminder: ValueReminder
}) {
  const { t, formatMonthName, formatMonthLong } = useWords()

  const next = nextValueMonth(reminder, month)
  const due = next !== null && next < current
  const sameYear = month.slice(0, 4) === current.slice(0, 4)
  return (
    <span className={due ? styles.carried : undefined}>
      {t.accounts.valueOf(
        sameYear ? formatMonthName(month) : formatMonthLong(month),
      )}
      {reminder !== 'monthly' &&
        reminder !== 'never' &&
        ` · ${t.values.reminder.names[reminder].toLowerCase()}`}
    </span>
  )
}

function AccountRow({
  item: { account, balance, converted, changeThisYear },
  month,
  arriving,
  raised,
}: {
  item: Item
  month: string
  /** What a recurring transfer brings every month, in the account's currency. */
  arriving?: number
  raised?: boolean
}) {
  const { t, formatMoney, formatPercent } = useWords()

  return (
    <li>
      <Row
        href={`/accounts/${account.id}`}
        raised={raised}
        lead={<AccountMark account={account} />}
        title={account.name}
        meta={
          balance.carriedFrom ? (
            <CarriedFrom
              month={balance.carriedFrom}
              current={month}
              reminder={account.valueReminder}
            />
          ) : arriving ? (
            <span className={styles.arriving}>
              {t.recurring.everyMonth(
                formatMoney(arriving, account.currency, { signed: true }),
              )}
            </span>
          ) : (
            `${t.accounts.types[account.type]} · ${account.currency}`
          )
        }
        trail={
          <Money
            minor={balance.minor}
            currency={account.currency}
            tone="debt"
          />
        }
        trailSub={
          converted || changeThisYear?.tenths ? (
            <>
              {converted && (
                <span className={styles.line}>
                  ≈ <Money {...converted} />
                </span>
              )}
              {!!changeThisYear?.tenths && (
                <span
                  className={`${styles.line} ${changeThisYear.tenths > 0 ? styles.up : styles.down}`}
                >
                  {t.accounts.thisYear(
                    formatPercent(changeThisYear.tenths / 1000, {
                      signed: true,
                    }),
                  )}
                </span>
              )}
            </>
          ) : undefined
        }
      />
    </li>
  )
}
