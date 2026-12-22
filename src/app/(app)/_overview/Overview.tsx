import Link from 'next/link'
import {
  accountsWithBalances,
  budgetsOverview,
  insightsData,
  monthValuesData,
  recurringOverview,
} from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { PairedBars } from '@/ui/charts/Chart.tsx'
import { formatMoney, formatMonthName } from '@/ui/format.ts'
import { periodOf } from '../_month/period.ts'
import {
  Card,
  EmptyState,
  Money,
  Note,
  Row,
  RowList,
  SpotIcon,
} from '@/ui/kit/index.ts'
import {
  AccountsIcon,
  CheckIcon,
  ForwardIcon,
  HomeIcon,
  ListIcon,
  PlanIcon,
  TagIcon,
} from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import {
  BudgetLine,
  BudgetNotes,
  BudgetSummary,
} from '../_budgets/BudgetParts.tsx'
import { SpendingGauge } from '../_budgets/SpendingGauge.tsx'
import budgetStyles from '../_budgets/budgets.module.scss'
import { nextUp } from '../_recurring/next-up.ts'
import { Occurrences } from '../_recurring/Occurrences.tsx'
import { ValuesReminder } from '../_values/ValuesReminder.tsx'
import { NetWorth } from './NetWorth.tsx'
import styles from './overview.module.scss'
import { previewAccounts } from './preview.ts'
import { setupSteps, type SetupSteps } from './setup.ts'

/** Přehled's content: net worth, values due, accounts and this month's spending (W-5, W-6). */
export async function Overview() {
  const user = await requireUser()
  const [data, items, values, budgets, recurring] = await Promise.all([
    insightsData(user.id),
    accountsWithBalances(user.id),
    monthValuesData(user.id),
    budgetsOverview(user.id),
    recurringOverview(user.id),
  ])
  const active = items.filter((i) => !i.account.archived)
  const steps = setupSteps(
    active.map((i) => i.account.type),
    budgets.total !== null,
    recurring.any,
  )
  const upcoming = nextUp(recurring.occurrences)
  if (active.length === 0) {
    return (
      <>
        <Card>
          <EmptyState icon={<HomeIcon />} title={cs.overview.emptyTitle}>
            {cs.overview.emptyBody}
          </EmptyState>
        </Card>
        {steps && <Setup steps={steps} />}
      </>
    )
  }
  const due = values.dueCount > 0
  return (
    <div className={styles.grid}>
      <div className={due ? styles.two : styles.all}>
        <NetWorth
          history={data.netWorth.map(({ month, total }) => ({ month, total }))}
          accountCount={active.length}
        />
      </div>
      {due && <ValuesReminder data={values} beside />}
      {steps && (
        <div className={styles.all}>
          <Setup steps={steps} />
        </div>
      )}
      <Accounts items={active} />
      <div className={styles.two}>
        {data.firstEntry === null ? (
          <NoEntries />
        ) : budgets.total ? (
          <BudgetSpending data={budgets} />
        ) : (
          <Spending data={data} />
        )}
      </div>
      {upcoming.length > 0 && (
        <div className={styles.all}>
          <Card
            icon={<PlanIcon />}
            title={cs.recurring.upcoming}
            action={
              <Link href="/plan?zobrazeni=kalendar">{cs.plan.calendar}</Link>
            }
          >
            <Occurrences items={upcoming} today={recurring.today} brief />
          </Card>
        </div>
      )}
    </div>
  )
}

function Accounts({
  items,
}: {
  items: Awaited<ReturnType<typeof accountsWithBalances>>
}) {
  return (
    <Card
      className={styles.plain}
      icon={<AccountsIcon />}
      title={cs.accounts.title}
      action={<Link href="/ucty">{cs.overview.allAccounts(items.length)}</Link>}
    >
      <RowList tinted>
        {previewAccounts(items).map(({ account, balance }) => (
          <li key={account.id}>
            <Row
              href={`/ucty/${account.id}`}
              tint={account.color}
              lead={<SpotIcon name={account.icon} tint={account.color} />}
              title={account.name}
              meta={`${cs.accounts.types[account.type]} · ${account.currency}`}
              trail={
                <Money
                  minor={balance.minor}
                  currency={account.currency}
                  tone="debt"
                />
              }
              trailSub={
                account.currency !== 'CZK' && balance.czk !== null ? (
                  <>
                    ≈{' '}
                    <Money
                      minor={balance.czk}
                      currency="CZK"
                      estimated={balance.estimated}
                    />
                  </>
                ) : undefined
              }
            />
          </li>
        ))}
      </RowList>
    </Card>
  )
}

/** This month against the budgets (R-14, AC-10): the gauge, or once over, what went over. */
function BudgetSpending({
  data,
}: {
  data: Awaited<ReturnType<typeof budgetsOverview>>
}) {
  const total = data.total!
  const period = periodOf(data.month, data.monthStart)
  const notable = data.budgeted.filter((c) =>
    total.state === 'over' ? c.state !== 'ok' : c.state === 'over',
  )
  return (
    <Card
      hero
      icon={<TagIcon />}
      title={cs.charts.spentIn(formatMonthName(data.month))}
      action={<Link href="/plan">{cs.budgets.open}</Link>}
    >
      {period && <p className={styles.muted}>{period}</p>}
      {total.state === 'over' ? (
        <BudgetSummary total={total} data={data} />
      ) : (
        <SpendingGauge total={total} data={data} />
      )}
      {notable.length > 0 && (
        <ul className={`${budgetStyles.list} ${budgetStyles.notable}`}>
          {notable.map((budget) => (
            <li key={budget.id} className={budgetStyles.row}>
              <BudgetLine budget={budget} monthPercent={data.monthPercent} />
            </li>
          ))}
        </ul>
      )}
      {data.otherCzk > 0 && (
        <p className={styles.muted}>
          {cs.budgets.outside(formatMoney(data.otherCzk, 'CZK'))}
        </p>
      )}
      <BudgetNotes data={data} />
    </Card>
  )
}

/** This month per category next to the average (AC-9), while there are no budgets. */
function Spending({
  data,
}: {
  data: Awaited<ReturnType<typeof insightsData>>
}) {
  const month = formatMonthName(data.months.at(-1)!)
  const period = periodOf(data.months.at(-1)!, data.monthStart)
  const spending = data.ranges[6].spending
  const average = cs.charts.average(spending.monthsInAverage)
  return (
    <Card
      hero
      icon={<TagIcon />}
      title={cs.charts.spentIn(month)}
      action={<Link href="/grafy">{cs.charts.seeCharts}</Link>}
    >
      {period && <p className={styles.muted}>{period}</p>}
      <div className={styles.spent}>
        <span className={styles.spentFigure}>
          <Money minor={data.flows.at(-1)?.spent ?? 0} currency="CZK" />
        </span>
        {spending.monthsInAverage > 0 && (
          <span className={styles.muted}>{average}</span>
        )}
      </div>
      {spending.categories.length === 0 ? (
        <Note>{cs.charts.noSpending}</Note>
      ) : (
        <PairedBars
          currency="CZK"
          names={[month, average]}
          rows={spending.categories.slice(0, 4).map((c) => ({
            id: c.id,
            label: c.name,
            icon: <SpotIcon name={c.icon} />,
            a: c.total,
            b: c.average,
          }))}
        />
      )}
    </Card>
  )
}

/** The first run's checklist. */
function Setup({ steps }: { steps: SetupSteps }) {
  const list = [
    {
      ...cs.overview.setup.accounts,
      done: steps.accounts,
      icon: 'wallet',
      tint: 'ochre',
      href: '/ucty',
    },
    {
      ...cs.overview.setup.investments,
      done: steps.investments,
      icon: 'trend',
      tint: 'slate',
      href: '/ucty',
    },
    {
      ...cs.overview.setup.budgets,
      done: steps.budgets,
      icon: 'pie',
      tint: 'sage',
      href: '/plan',
    },
    {
      ...cs.overview.setup.recurring,
      done: steps.recurring,
      icon: 'umbrella',
      tint: 'plum',
      href: '/plan?zobrazeni=kalendar',
    },
  ] as const
  const done = list.filter((step) => step.done).length
  return (
    <Card
      className={styles.plain}
      icon={<ListIcon />}
      title={cs.overview.setup.title}
    >
      <p className={styles.lead}>{cs.overview.setup.lead(done, list.length)}</p>
      <RowList>
        {list.map((step) => (
          <li key={step.icon}>
            <Row
              href={step.done ? undefined : step.href}
              lead={<SpotIcon name={step.icon} tint={step.tint} />}
              title={step.done ? <s>{step.title}</s> : step.title}
              meta={step.hint}
              trail={
                step.done ? (
                  <span className={styles.done}>
                    <CheckIcon />
                    <span className="sr-only">{cs.overview.setup.done}</span>
                  </span>
                ) : (
                  <span className={styles.open}>
                    <ForwardIcon />
                  </span>
                )
              }
            />
          </li>
        ))}
      </RowList>
    </Card>
  )
}

function NoEntries() {
  return (
    <section>
      <h2 className={styles.heading}>
        <ListIcon />
        {cs.transactions.title}
      </h2>
      <p className={styles.noEntries}>{cs.overview.noEntries}</p>
    </section>
  )
}
