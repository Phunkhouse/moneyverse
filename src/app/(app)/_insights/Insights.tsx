'use client'

import { useState } from 'react'
import type {
  CategoryCompared,
  ChartRange,
  InsightsData,
} from '@/app/_lib/money.ts'
import {
  ColumnChart,
  Legend,
  LineChart,
  StackedColumns,
} from '@/ui/charts/Chart.tsx'
import {
  formatMoney,
  formatMonthLong,
  formatMonthName,
  formatMonthNumeric,
  formatMonthShort,
  formatPercent,
} from '@/ui/format.ts'
import {
  Banner,
  Card,
  ChoiceChips,
  FoldRow,
  Money,
  Note,
  Row,
  RowList,
  Segmented,
  SpotIcon,
} from '@/ui/kit/index.ts'
import { AccountsIcon, ChartsIcon, ListIcon, TagIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { DISPLAY_GROUPS } from '../ucty/view.ts'
import { periodOf } from '../_month/period.ts'
import styles from './insights.module.scss'

/** The part of the data the chosen range shows, with its month labels. */
type Shown = {
  data: InsightsData
  /** What the server computed for the range. */
  sums: InsightsData['ranges'][ChartRange]
  /** The index of the range's first month. */
  from: number
  labels: string[]
  tipLabels: string[]
}

const wholeIn = (currency: InsightsData['currency']) => (minor: number) =>
  formatMoney(minor, currency, { decimals: 'never' })

/** The Grafy screen: net worth, spending, comparison and income (AC-7, R-10, R-12, R-13). */
export function Insights({ data }: { data: InsightsData }) {
  const [range, setRange] = useState<ChartRange>('12')
  const all = data.months.length
  const months = range === 'all' ? data.months : data.months.slice(-range)
  const shown: Shown = {
    data,
    sums: data.ranges[range],
    from: all - months.length,
    // Past a year, a month's name alone would repeat.
    labels: months.map(
      months.length > 12 ? formatMonthNumeric : formatMonthShort,
    ),
    tipLabels: months.map(formatMonthLong),
  }
  return (
    <>
      {/* A shorter history looks the same in every range. */}
      {all > 6 && (
        <Segmented<ChartRange>
          label={cs.charts.range}
          value={range}
          onChange={setRange}
          options={[
            { value: '6', label: cs.charts.months(6) },
            { value: '12', label: cs.charts.months(12) },
            ...(all > 12
              ? [{ value: 'all' as const, label: cs.charts.all }]
              : []),
          ]}
        />
      )}
      {range !== 'all' && all < Number(range) && (
        <Note>{cs.charts.covers(all)}</Note>
      )}
      {[...data.netWorth, ...data.flows]
        .filter((m) => m.month >= months[0])
        .some((m) => m.missingRate) && (
        <Banner tone="attention">{cs.charts.missingNote}</Banner>
      )}
      <div className={styles.grid}>
        <NetWorth {...shown} />
        <Spending {...shown} />
        <Comparison {...shown} />
        <IncomeAndSpending {...shown} />
      </div>
    </>
  )
}

function NetWorth({ data, sums, from, labels, tipLabels }: Shown) {
  const whole = wholeIn(data.currency)
  const months = data.netWorth.slice(from)
  const now = months.at(-1)!
  const groups = DISPLAY_GROUPS.map(({ key, tint }) => ({
    name: cs.accounts.groups[key],
    color: `var(--${tint})`,
    values: months.map((m) => m.assets[key]),
    now: now.assets[key],
  }))
    .filter((group) => group.values.some((value) => value !== 0))
    // The largest at the bottom of the columns and first in the legend.
    .sort((a, b) => b.now - a.now)
  const debts = months.map((m) => m.debt)
  const parts = [
    ...groups,
    ...(debts.some((debt) => debt !== 0)
      ? [{ name: cs.charts.debt, color: 'var(--neg)', values: debts }]
      : []),
  ]
  const assets = groups.reduce((sum, group) => sum + group.now, 0)
  return (
    <Card
      className={`${styles.plain} ${styles.span}`}
      icon={<ChartsIcon />}
      title={cs.charts.netWorth}
    >
      <div className={styles.worth}>
        <span className={styles.figure}>{whole(now.total)}</span>
        {sums.change && (
          <span
            className={styles.change}
            data-trend={trendOf(sums.change.tenths)}
          >
            {cs.charts.change(
              formatPercent(sums.change.tenths / 1000, { signed: true }),
              cs.charts.months(sums.change.months),
            )}
          </span>
        )}
      </div>
      <div className={styles.chart}>
        <StackedColumns
          label={cs.charts.composition}
          labels={labels}
          tipLabels={tipLabels}
          currency={data.currency}
          total={{
            name: cs.charts.netWorth,
            values: months.map((m) => m.total),
          }}
          parts={parts}
        />
      </div>
      <Legend
        items={[
          ...groups.map(({ name, color, now }) => ({
            name:
              assets > 0
                ? cs.charts.share(
                    name,
                    formatPercent(now / assets, { digits: 0 }),
                  )
                : name,
            color,
          })),
          ...parts.slice(groups.length),
        ]}
      />
      <Note className={styles.note}>
        {cs.charts.compositionNote(data.currency)}
        {months.some((m) => m.estimated) && ` ${cs.charts.estimatedNote}`}
      </Note>
    </Card>
  )
}

const ALL = 'all'

function Spending({ data, sums, from, labels, tipLabels }: Shown) {
  const whole = wholeIn(data.currency)
  const [chosen, setChosen] = useState(ALL)
  const main = data.categories.find((c) => c.id === chosen)
  const [chosenPart, setChosenPart] = useState(ALL)
  const part = main?.parts.find((c) => c.id === chosenPart)
  const category = part ?? main
  const name = part ? `${main!.name} · ${partName(part, main!.id)}` : main?.name
  const { monthsInAverage, categories, average: averageOfAll } = sums.spending
  const average =
    monthsInAverage === 0
      ? null
      : category
        ? ((part
            ? categories
                .find((c) => c.id === main!.id)
                ?.parts.find((c) => c.id === part.id)
            : categories.find((c) => c.id === category.id)
          )?.average ?? 0)
        : averageOfAll
  const averageLabel = cs.charts.average(monthsInAverage)
  return (
    <Card
      className={styles.plain}
      icon={<ListIcon />}
      title={cs.charts.spendingByMonth}
    >
      {data.categories.length === 0 ? (
        <Note>{cs.charts.noSpendingYet}</Note>
      ) : (
        <>
          {data.categories.length > 1 && (
            <ChoiceChips
              label={cs.charts.category}
              hideLabel
              scroll
              className={styles.chips}
              options={[
                { value: ALL, label: cs.charts.allSpending },
                ...data.categories.map((c) => ({ value: c.id, label: c.name })),
              ]}
              value={main?.id ?? ALL}
              onValueChange={(next) => {
                setChosen(next)
                setChosenPart(ALL)
              }}
            />
          )}
          {main && main.parts.length > 0 && (
            <ChoiceChips
              label={cs.charts.parts(main.name)}
              hideLabel
              scroll
              className={styles.chips}
              options={[
                { value: ALL, label: cs.charts.wholeCategory },
                ...main.parts.map((c) => ({
                  value: c.id,
                  label: partName(c, main.id),
                })),
              ]}
              value={part?.id ?? ALL}
              onValueChange={setChosenPart}
            />
          )}
          <div className={styles.chart}>
            <ColumnChart
              label={
                name ? cs.charts.spendingOf(name) : cs.charts.spendingByMonth
              }
              name={name ?? cs.charts.spending}
              labels={labels}
              tipLabels={tipLabels}
              currency={data.currency}
              values={
                category
                  ? category.spent.slice(from)
                  : data.flows.slice(from).map((f) => f.spent)
              }
              reference={
                average === null
                  ? undefined
                  : { value: average, label: averageLabel }
              }
            />
          </div>
          {average !== null && (
            <Legend
              items={[
                {
                  name: cs.charts.averageIs(averageLabel, whole(average)),
                  dash: true,
                },
              ]}
            />
          )}
          <Note className={styles.note}>{cs.charts.currentMonthNote}</Note>
        </>
      )}
    </Card>
  )
}

/** A part's short name; one with its main category's id is what went straight to that. */
const partName = (part: { id: string; name: string }, mainId: string) =>
  part.id === mainId ? cs.charts.direct : part.name

/** This month per category against the average, each with the difference in percent (AC-9). */
function Comparison({ data, sums }: Shown) {
  const whole = wholeIn(data.currency)
  const { categories, monthsInAverage } = sums.spending
  const period = periodOf(data.months.at(-1)!, data.monthStart)
  const folds = categories.some((c) => c.parts.length > 0)
  const row = (c: CategoryCompared, title: string) => (
    <Row
      lead={<SpotIcon name={c.icon} />}
      title={title}
      meta={c.average !== null && cs.charts.averageShort(whole(c.average))}
      trail={
        <span className={styles.compared}>
          <Money minor={c.total} currency={data.currency} decimals="never" />
          {c.average !== null && (
            <span
              className={styles.delta}
              data-trend={trendOf(-(c.changePercent ?? 0))}
            >
              {c.changePercent === null
                ? cs.charts.newSpending
                : formatPercent(c.changePercent / 100, {
                    signed: true,
                    digits: 0,
                  })}
            </span>
          )}
        </span>
      }
    />
  )
  return (
    <Card
      className={`${styles.plain} ${styles.tall}`}
      icon={<TagIcon />}
      title={cs.charts.vsAverage(formatMonthName(data.months.at(-1)!))}
    >
      {period && <p className={styles.period}>{period}</p>}
      {categories.length === 0 ? (
        <Note>{cs.charts.noSpending}</Note>
      ) : (
        <>
          <RowList>
            {categories.map((c) => (
              <li key={c.id}>
                <FoldRow aligned={folds} row={row(c, c.name)}>
                  {c.parts.length > 0 && (
                    <RowList>
                      {c.parts.map((part) => (
                        <li key={part.id}>{row(part, partName(part, c.id))}</li>
                      ))}
                    </RowList>
                  )}
                </FoldRow>
              </li>
            ))}
          </RowList>
          <Note className={styles.note}>
            {monthsInAverage === 0
              ? cs.charts.noHistory
              : `${cs.charts.average(monthsInAverage)}. ${cs.charts.currentMonthNote}`}
          </Note>
        </>
      )}
    </Card>
  )
}

function IncomeAndSpending({ data, sums, from, labels, tipLabels }: Shown) {
  const whole = wholeIn(data.currency)
  const flows = data.flows.slice(from)
  return (
    <Card
      className={styles.plain}
      icon={<AccountsIcon />}
      title={cs.charts.incomeVsSpending}
    >
      <p className={styles.period}>
        {cs.charts.totalFor(cs.charts.months(flows.length))}
      </p>
      <dl className={styles.tiles}>
        <div className={styles.income}>
          <dt>{cs.charts.income}</dt>
          <dd>{whole(sums.income)}</dd>
        </div>
        <div>
          <dt>{cs.charts.spending}</dt>
          <dd>{whole(sums.spent)}</dd>
        </div>
      </dl>
      {sums.saved < 0 ? (
        <p className={styles.saved}>
          {cs.charts.overspent} <b>{whole(-sums.saved)}</b>{' '}
          {cs.charts.overspentRest}
        </p>
      ) : (
        sums.savedPercent !== null && (
          <p className={styles.saved}>
            {cs.charts.saved} <b>{whole(sums.saved)}</b>
            {cs.charts.savedShare(
              formatPercent(sums.savedPercent / 100, { digits: 0 }),
            )}
          </p>
        )
      )}
      <div className={styles.chart}>
        <LineChart
          label={cs.charts.incomeVsSpending}
          labels={labels}
          tipLabels={tipLabels}
          currency={data.currency}
          zero
          series={[
            {
              name: cs.charts.income,
              color: 'var(--s3)',
              values: flows.map((f) => f.income),
            },
            {
              name: cs.charts.spending,
              color: 'var(--s2)',
              values: flows.map((f) => f.spent),
            },
          ]}
        />
      </div>
      <Legend
        items={[
          { name: cs.charts.income, color: 'var(--s3)' },
          { name: cs.charts.spending, color: 'var(--s2)' },
        ]}
      />
    </Card>
  )
}

/** Whether a change is good news, for its colour; the sign always says it too. */
function trendOf(change: number) {
  return change > 0 ? 'good' : change < 0 ? 'bad' : undefined
}
