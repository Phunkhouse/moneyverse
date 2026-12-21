import Link from 'next/link'
import {
  accountsWithBalances,
  insightsData,
  monthValuesData,
} from '@/app/_lib/money.ts'
import { requireUser } from '@/app/_lib/session.ts'
import { PairedBars } from '@/ui/charts/Chart.tsx'
import { formatMonthName } from '@/ui/format.ts'
import {
  Card,
  EmptyState,
  Money,
  Note,
  Row,
  RowList,
  SpotIcon,
  accountIcon,
  accountTint,
} from '@/ui/kit/index.ts'
import {
  AccountsIcon,
  CheckIcon,
  ClockIcon,
  ForwardIcon,
  HomeIcon,
  ListIcon,
  TagIcon,
} from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { MonthValuesButton } from '../_values/MonthValues.tsx'
import { NetWorth } from './NetWorth.tsx'
import styles from './overview.module.scss'
import { previewAccounts } from './preview.ts'
import { setupSteps, type SetupSteps } from './setup.ts'

/** Přehled's content: net worth, values due, accounts and this month's spending (W-5, W-6). */
export async function Overview() {
  const user = await requireUser()
  const [data, items, values] = await Promise.all([
    insightsData(user.id),
    accountsWithBalances(user.id),
    monthValuesData(user.id),
  ])
  const active = items.filter((i) => !i.account.archived)
  const steps = setupSteps(
    active.map((i) => i.account.type),
    data.firstEntry,
    data.today,
  )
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
        <NetWorth history={data.history} accountCount={active.length} />
      </div>
      {due && <ValuesReminder data={values} />}
      {steps && (
        <div className={styles.all}>
          <Setup steps={steps} />
        </div>
      )}
      <Accounts items={active} />
      <div className={styles.two}>
        {data.firstEntry === null ? <NoEntries /> : <Spending data={data} />}
      </div>
    </div>
  )
}

/** W-5: once the month has turned, last month's investment values are due. */
function ValuesReminder({
  data,
}: {
  data: Awaited<ReturnType<typeof monthValuesData>>
}) {
  return (
    <section className={styles.reminder}>
      <span className={styles.accent}>
        <ClockIcon />
      </span>
      <p>{cs.values.due(formatMonthName(data.months[0]), data.dueCount)}</p>
      <p className={styles.reminderMore}>{cs.values.cardBody}</p>
      <MonthValuesButton
        data={data}
        label={cs.values.enterShort}
        variant="primary"
        month={data.months[0]}
      />
    </section>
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
              tint={accountTint(account.type, account.currency)}
              lead={
                <SpotIcon name={accountIcon(account.type, account.currency)} />
              }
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

/** This month per category next to the average (AC-9). The budget gauge comes with R-14. */
function Spending({
  data,
}: {
  data: Awaited<ReturnType<typeof insightsData>>
}) {
  const month = formatMonthName(data.months.at(-1)!)
  const spending = data.comparison[6]
  const average = cs.charts.average(spending.monthsInAverage)
  return (
    <Card
      hero
      icon={<TagIcon />}
      title={cs.charts.spentIn(month)}
      action={<Link href="/grafy">{cs.charts.seeCharts}</Link>}
    >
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

/** The first run's checklist. Budgets and recurring payments join it with R-14 and R-15. */
function Setup({ steps }: { steps: SetupSteps }) {
  const list = [
    { ...cs.overview.setup.accounts, done: steps.accounts, icon: 'wallet' },
    {
      ...cs.overview.setup.investments,
      done: steps.investments,
      icon: 'trend',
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
              href={step.done ? undefined : '/ucty'}
              lead={<SpotIcon name={step.icon} />}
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
