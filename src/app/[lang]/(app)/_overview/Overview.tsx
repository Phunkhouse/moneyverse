import Link from 'next/link'
import {
  accountsWithBalances,
  budgetsOverview,
  everydayOverview,
  insightsData,
  monthValuesData,
  recurringOverview,
  recentAccountUse,
} from '@/app/_lib/money.ts'
import { netWorthChange } from '@/server/money/reports.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { PairedBars } from '@/ui/charts/Chart.tsx'

import { periodOf } from '../_month/period.ts'
import {
  Card,
  EmptyState,
  Money,
  Note,
  Row,
  RowList,
  AccountMark,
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
import { useWords } from '#words'
import { getWords } from '@/ui/use-words.server.ts'
import {
  BudgetLine,
  BudgetNotes,
  BudgetSummary,
  DaysToGo,
} from '../_budgets/BudgetParts.tsx'
import { SpendingGauge } from '../_budgets/SpendingGauge.tsx'
import budgetStyles from '../_budgets/budgets.module.scss'
import { nextUp } from '../_recurring/next-up.ts'
import { Occurrences } from '../_recurring/Occurrences.tsx'
import { ValuesReminder } from '../_values/ValuesReminder.tsx'
import { orderedAccount } from '../_order/account.ts'
import { ChangeOrder } from '../_order/ChangeOrder.tsx'
import orderStyles from '../_order/order.module.scss'
import { Everyday } from './Everyday.tsx'
import { NetWorthStrip } from './NetWorthStrip.tsx'
import styles from './overview.module.scss'
import { PREVIEW_COUNT, previewAccounts } from './preview.ts'
import { setupSteps, type SetupSteps } from './setup.ts'

/** Přehled's content: the everyday balance, net worth, values due, accounts and this month's spending (W-5, W-6). */
export async function Overview() {
  const { t } = await getWords()

  const user = await requireUser()
  const [data, everyday, items, uses, values, budgets, recurring] =
    await Promise.all([
      insightsData(user.id),
      everydayOverview(user.id),
      accountsWithBalances(user.id),
      recentAccountUse(user.id),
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
          <EmptyState icon={<HomeIcon />} title={t.overview.emptyTitle}>
            {t.overview.emptyBody}
          </EmptyState>
        </Card>
        {steps && <Setup steps={steps} />}
      </>
    )
  }
  const due = values.dueCount > 0 && !values.reminderClosed
  const netWorth = data.netWorth.slice(data.netWorthFrom)
  return (
    <div className={`${styles.grid} ${due ? styles.withReminder : ''}`}>
      <div className={`${styles.all} ${styles.top}`}>
        {everyday && <Everyday balance={everyday} />}
        <NetWorthStrip
          now={netWorth.at(-1)!}
          currency={data.currency}
          change={netWorthChange(netWorth, 1)?.tenths ?? null}
          trend={netWorth.slice(-12).map((m) => m.total)}
        />
        {(everyday?.missingRate || netWorth.at(-1)!.missingRate) && (
          <Note>{t.overview.missingRate}</Note>
        )}
      </div>
      {due && (
        <div className={styles.reminder}>
          <ValuesReminder data={values} beside />
        </div>
      )}
      {steps && (
        <div className={styles.all}>
          <Setup steps={steps} />
        </div>
      )}
      <div className={styles.accounts}>
        <Accounts items={active} uses={uses} />
      </div>
      <div className={`${styles.two} ${styles.spending}`}>
        {data.firstEntry === null ? (
          <NoEntries />
        ) : budgets.total ? (
          <BudgetSpending data={budgets} />
        ) : (
          <Spending data={data} />
        )}
      </div>
      {upcoming.length > 0 && (
        <div className={`${due ? styles.two : styles.all} ${styles.upcoming}`}>
          <Card
            icon={<PlanIcon />}
            title={t.recurring.upcoming}
            action={<Link href="/plan?view=calendar">{t.plan.calendar}</Link>}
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
  uses,
}: {
  items: Awaited<ReturnType<typeof accountsWithBalances>>
  uses: Awaited<ReturnType<typeof recentAccountUse>>
}) {
  const { t, compareNames } = useWords()

  const { shown, rest, arranged } = previewAccounts(compareNames, items, uses)
  return (
    <Card
      className={styles.plain}
      icon={<AccountsIcon />}
      title={t.accounts.title}
      action={
        <span className={orderStyles.action}>
          {items.length > 1 && (
            <ChangeOrder
              list="overview"
              sections={[
                {
                  title: t.accounts.title,
                  accounts: [...shown, ...rest].map((i) => orderedAccount(i)),
                },
              ]}
              shown={PREVIEW_COUNT}
              arranged={arranged}
            />
          )}
          <Link href="/accounts">{t.overview.allAccounts(items.length)}</Link>
        </span>
      }
    >
      <RowList tinted>
        {shown.map(({ account, balance, converted }) => (
          <li key={account.id}>
            <Row
              href={`/accounts/${account.id}`}
              tint={account.color}
              lead={<AccountMark account={account} />}
              title={account.name}
              meta={`${t.accounts.types[account.type]} · ${account.currency}`}
              trail={
                <Money
                  minor={balance.minor}
                  currency={account.currency}
                  tone="debt"
                />
              }
              trailSub={
                converted ? (
                  <>
                    ≈ <Money {...converted} />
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
  const { t, formatMonthName, formatMoney, formatPeriod } = useWords()

  const total = data.total!
  const over = total.state === 'over'
  const period = periodOf(formatPeriod, data.month, data.monthStart)
  const notable = data.budgeted.filter((b) =>
    over ? b.state !== 'ok' : b.state === 'over',
  )
  return (
    <Card
      hero
      icon={over ? <PlanIcon /> : <TagIcon />}
      title={
        over
          ? t.budgets.summary(formatMonthName(data.month))
          : t.charts.spentIn(formatMonthName(data.month))
      }
      action={<Link href="/plan">{t.budgets.open}</Link>}
    >
      {over ? (
        <>
          <p className={budgetStyles.toGo}>
            <DaysToGo data={data} />
          </p>
          <BudgetSummary total={total} data={data} />
        </>
      ) : (
        <>
          {period && <p className={styles.muted}>{period}</p>}
          <SpendingGauge total={total} data={data} />
        </>
      )}
      {notable.length > 0 && (
        <ul className={`${budgetStyles.list} ${budgetStyles.notable}`}>
          {notable.map((budget) => (
            <li key={budget.id} className={budgetStyles.row}>
              <BudgetLine
                budget={budget}
                currency={data.currency}
                monthPercent={data.monthPercent}
              />
            </li>
          ))}
        </ul>
      )}
      {data.other > 0 && (
        <p className={styles.muted}>
          {t.budgets.outside(formatMoney(data.other, data.currency))}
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
  const { formatMonthName, formatPeriod, t } = useWords()

  const month = formatMonthName(data.months.at(-1)!)
  const period = periodOf(formatPeriod, data.months.at(-1)!, data.monthStart)
  const spending = data.ranges[6].spending
  const average = t.charts.average(spending.monthsInAverage)
  return (
    <Card
      hero
      icon={<TagIcon />}
      title={t.charts.spentIn(month)}
      action={<Link href="/charts">{t.charts.seeCharts}</Link>}
    >
      {period && <p className={styles.muted}>{period}</p>}
      <div className={styles.spent}>
        <span className={styles.spentFigure}>
          <Money
            figure
            minor={data.flows.at(-1)?.spent ?? 0}
            currency={data.currency}
          />
        </span>
        {spending.monthsInAverage > 0 && (
          <span className={styles.muted}>{average}</span>
        )}
      </div>
      {spending.categories.length === 0 ? (
        <Note>{t.charts.noSpending}</Note>
      ) : (
        <PairedBars
          currency={data.currency}
          names={[month, average]}
          rows={spending.categories.slice(0, 4).map((c) => ({
            id: c.id,
            label: c.name,
            icon: <SpotIcon name={c.icon} tint={c.color} />,
            a: c.total,
            b: c.average,
            parts: c.parts.map((part) => ({
              id: part.id,
              label: part.id === c.id ? t.charts.direct : part.name,
              icon: <SpotIcon name={part.icon} tint={part.color} />,
              a: part.total,
              b: part.average,
            })),
          }))}
        />
      )}
    </Card>
  )
}

/** The first run's checklist. */
function Setup({ steps }: { steps: SetupSteps }) {
  const { t } = useWords()

  const list = [
    {
      ...t.overview.setup.accounts,
      done: steps.accounts,
      icon: 'wallet',
      tint: 'ochre',
      href: '/accounts',
    },
    {
      ...t.overview.setup.investments,
      done: steps.investments,
      icon: 'trend',
      tint: 'slate',
      href: '/accounts',
    },
    {
      ...t.overview.setup.budgets,
      done: steps.budgets,
      icon: 'pie',
      tint: 'sage',
      href: '/plan',
    },
    {
      ...t.overview.setup.recurring,
      done: steps.recurring,
      icon: 'umbrella',
      tint: 'plum',
      href: '/plan?view=calendar',
    },
  ] as const
  const done = list.filter((step) => step.done).length
  return (
    <Card
      className={styles.plain}
      icon={<ListIcon />}
      title={t.overview.setup.title}
    >
      <p className={styles.lead}>{t.overview.setup.lead(done, list.length)}</p>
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
                    <span className="sr-only">{t.overview.setup.done}</span>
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
  const { t } = useWords()

  return (
    <section>
      <h2 className={styles.heading}>
        <ListIcon />
        {t.transactions.title}
      </h2>
      <p className={styles.noEntries}>{t.overview.noEntries}</p>
    </section>
  )
}
