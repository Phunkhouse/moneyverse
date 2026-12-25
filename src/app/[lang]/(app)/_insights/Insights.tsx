'use client'

import { useState } from 'react'
import type {
  CategoryCompared,
  ChartRange,
  InsightsData,
  WorthData,
} from '@/app/_lib/money.ts'
import { ColumnChart, Legend, LineChart } from '@/ui/charts/Chart.tsx'
import { formatMonthNumeric } from '@/ui/format.ts'
import {
  Banner,
  Card,
  ChoiceChips,
  Figure,
  FoldRow,
  Money,
  Note,
  Row,
  RowList,
  Segmented,
  SpotIcon,
} from '@/ui/kit/index.ts'
import { AccountsIcon, ListIcon, TagIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import type { Messages } from '@/ui/messages/index.ts'
import { IncludeArchived } from '../_archived/IncludeArchived.tsx'
import { periodOf } from '../_month/period.ts'
import { NetWorth } from './NetWorth.tsx'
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

/** Amounts in whole units, for the charts. */
function useWhole(currency: InsightsData['currency']) {
  const { formatMoney } = useWords()
  return (minor: number) => formatMoney(minor, currency, { decimals: 'never' })
}

/** The Grafy screen: net worth, spending, comparison and income (AC-7, R-10, R-12, R-13). */
export function Insights({
  data,
  worth,
}: {
  data: InsightsData
  worth: WorthData | null
}) {
  const { formatMonthShort, formatMonthLong, t } = useWords()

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
      {(worth?.graphs.all?.missingRate ||
        data.flows.slice(-months.length).some((m) => m.missingRate)) && (
        <Banner tone="attention">{t.charts.missingNote}</Banner>
      )}
      {data.archived.any && (
        <IncludeArchived included={data.archived.included} />
      )}
      {worth && <NetWorth data={worth} />}
      {/* The rest works in whole months, so its range is its own (MON-119). A shorter history looks
          the same in every range. */}
      {all > 6 && (
        <Segmented<ChartRange>
          label={t.charts.range}
          value={range}
          onChange={setRange}
          options={[
            { value: '6', label: t.charts.months(6) },
            { value: '12', label: t.charts.months(12) },
            ...(all > 12
              ? [{ value: 'all' as const, label: t.charts.all }]
              : []),
          ]}
        />
      )}
      {range !== 'all' && all < Number(range) && (
        <Note>{t.charts.covers(all)}</Note>
      )}
      <div className={styles.grid}>
        <Spending {...shown} />
        <Comparison {...shown} />
        <IncomeAndSpending {...shown} />
      </div>
    </>
  )
}

const ALL = 'all'

function Spending({ data, sums, from, labels, tipLabels }: Shown) {
  const { t } = useWords()

  const whole = useWhole(data.currency)
  const [chosen, setChosen] = useState(ALL)
  const main = data.categories.find((c) => c.id === chosen)
  const [chosenPart, setChosenPart] = useState(ALL)
  const part = main?.parts.find((c) => c.id === chosenPart)
  const category = part ?? main
  const name = part
    ? `${main!.name} · ${partName(t, part, main!.id)}`
    : main?.name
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
  const averageLabel = t.charts.average(monthsInAverage)
  return (
    <Card
      className={styles.plain}
      icon={<ListIcon />}
      title={t.charts.spendingByMonth}
    >
      {data.categories.length === 0 ? (
        <Note>{t.charts.noSpendingYet}</Note>
      ) : (
        <>
          {data.categories.length > 1 && (
            <ChoiceChips
              label={t.charts.category}
              hideLabel
              scroll
              className={styles.chips}
              options={[
                { value: ALL, label: t.charts.allSpending },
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
              label={t.charts.parts(main.name)}
              hideLabel
              scroll
              className={styles.chips}
              options={[
                { value: ALL, label: t.charts.wholeCategory },
                ...main.parts.map((c) => ({
                  value: c.id,
                  label: partName(t, c, main.id),
                })),
              ]}
              value={part?.id ?? ALL}
              onValueChange={setChosenPart}
            />
          )}
          <div className={styles.chart}>
            <ColumnChart
              label={
                name ? t.charts.spendingOf(name) : t.charts.spendingByMonth
              }
              name={name ?? t.charts.spending}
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
                  name: t.charts.averageIs(averageLabel, whole(average)),
                  dash: true,
                },
              ]}
            />
          )}
          <Note className={styles.note}>{t.charts.currentMonthNote}</Note>
        </>
      )}
    </Card>
  )
}

/** A part's short name; one with its main category's id is what went straight to that. */
const partName = (
  t: Messages,
  part: { id: string; name: string },
  mainId: string,
) => (part.id === mainId ? t.charts.direct : part.name)

/** This month per category against the average, each with the difference in percent (AC-9). */
function Comparison({ data, sums }: Shown) {
  const { t, formatPercent, formatMonthName, formatPeriod } = useWords()

  const whole = useWhole(data.currency)
  const { categories, monthsInAverage } = sums.spending
  const period = periodOf(formatPeriod, data.months.at(-1)!, data.monthStart)
  const folds = categories.some((c) => c.parts.length > 0)
  const row = (c: CategoryCompared, title: string) => (
    <Row
      lead={<SpotIcon name={c.icon} tint={c.color} />}
      title={title}
      meta={c.average !== null && t.charts.averageShort(whole(c.average))}
      trail={
        <span className={styles.compared}>
          <Money minor={c.total} currency={data.currency} decimals="never" />
          {c.average !== null && (
            <span
              className={styles.delta}
              data-trend={trendOf(-(c.changePercent ?? 0))}
            >
              {c.changePercent === null
                ? t.charts.newSpending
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
      title={t.charts.vsAverage(formatMonthName(data.months.at(-1)!))}
    >
      {period && <p className={styles.period}>{period}</p>}
      {categories.length === 0 ? (
        <Note>{t.charts.noSpending}</Note>
      ) : (
        <>
          <RowList>
            {categories.map((c) => (
              <li key={c.id}>
                <FoldRow aligned={folds} row={row(c, c.name)}>
                  {c.parts.length > 0 && (
                    <RowList>
                      {c.parts.map((part) => (
                        <li key={part.id}>
                          {row(part, partName(t, part, c.id))}
                        </li>
                      ))}
                    </RowList>
                  )}
                </FoldRow>
              </li>
            ))}
          </RowList>
          <Note className={styles.note}>
            {monthsInAverage === 0
              ? t.charts.noHistory
              : `${t.charts.average(monthsInAverage)}. ${t.charts.currentMonthNote}`}
          </Note>
        </>
      )}
    </Card>
  )
}

function IncomeAndSpending({ data, sums, from, labels, tipLabels }: Shown) {
  const { t, formatPercent } = useWords()

  const whole = useWhole(data.currency)
  const flows = data.flows.slice(from)
  return (
    <Card
      className={styles.plain}
      icon={<AccountsIcon />}
      title={t.charts.incomeVsSpending}
    >
      <p className={styles.period}>
        {t.charts.totalFor(t.charts.months(flows.length))}
      </p>
      <dl className={styles.tiles}>
        <div className={styles.income}>
          <dt>{t.charts.income}</dt>
          <dd>
            <Figure text={whole(sums.income)} />
          </dd>
        </div>
        <div>
          <dt>{t.charts.spending}</dt>
          <dd>
            <Figure text={whole(sums.spent)} />
          </dd>
        </div>
      </dl>
      {sums.saved < 0 ? (
        <p className={styles.saved}>
          {t.charts.overspent} <b>{whole(-sums.saved)}</b>{' '}
          {t.charts.overspentRest}
        </p>
      ) : (
        sums.savedPercent !== null && (
          <p className={styles.saved}>
            {t.charts.saved} <b>{whole(sums.saved)}</b>
            {t.charts.savedShare(
              formatPercent(sums.savedPercent / 100, { digits: 0 }),
            )}
          </p>
        )
      )}
      <div className={styles.chart}>
        <LineChart
          label={t.charts.incomeVsSpending}
          labels={labels}
          tipLabels={tipLabels}
          currency={data.currency}
          zero
          series={[
            {
              name: t.charts.income,
              color: 'var(--s3)',
              values: flows.map((f) => f.income),
            },
            {
              name: t.charts.spending,
              color: 'var(--s2)',
              values: flows.map((f) => f.spent),
            },
          ]}
        />
      </div>
      <Legend
        items={[
          { name: t.charts.income, color: 'var(--s3)' },
          { name: t.charts.spending, color: 'var(--s2)' },
        ]}
      />
    </Card>
  )
}

/** Whether a change is good news, for its colour; the sign always says it too. */
function trendOf(change: number) {
  return change > 0 ? 'good' : change < 0 ? 'bad' : undefined
}
