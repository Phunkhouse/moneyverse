'use client'

import {
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
} from 'react'
import type { ForecastView, forecastsOverview } from '@/app/_lib/money.ts'
import { daysBetween } from '@/server/money/calendar.ts'
import type { ForecastState } from '@/server/money/forecasts.ts'
import { ForecastChart, type ForecastTone } from '@/ui/charts/ForecastChart.tsx'
import type { Currency, IsoDate } from '@/ui/format.ts'
import {
  Button,
  ButtonLink,
  Card,
  Disclosure,
  EmptyState,
  Figure,
  figureEms,
  Money,
  Row,
  RowList,
  Sheet,
  SpotIcon,
} from '@/ui/kit/index.ts'
import {
  ChartsIcon,
  CheckCircleIcon,
  ClockIcon,
  CrossCircleIcon,
  EqualCircleIcon,
  PlusIcon,
} from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { undoForecastAction } from './actions.ts'
import { ForecastForm } from './ForecastForm.tsx'
import styles from './forecasts.module.scss'

export type ForecastsData = Awaited<ReturnType<typeof forecastsOverview>>

const LOOKS: Record<ForecastState, { tone: ForecastTone; icon: ReactNode }> = {
  too_early: { tone: 'early', icon: <ClockIcon /> },
  on_track: { tone: 'good', icon: <CheckCircleIcon /> },
  too_close: { tone: 'close', icon: <EqualCircleIcon /> },
  not_working_out: { tone: 'bad', icon: <CrossCircleIcon /> },
  paid_off: { tone: 'good', icon: <CheckCircleIcon /> },
  not_paid_off: { tone: 'bad', icon: <CrossCircleIcon /> },
}

/** Plán's forecasts (R-36, MON-125, MON-126) and the sheet that sets one up. */
export function Forecasts({ data }: { data: ForecastsData }) {
  const { t } = useWords()

  const { notify } = useQuickAdd()
  const [chosen, setChosen] = useState<string | null>(null)
  // What the sheet opens on, kept while it closes.
  const [form, setForm] = useState<
    Pick<ComponentProps<typeof ForecastForm>, 'edit'>
  >({})
  const [open, setOpen] = useState(false)
  const show = (next: typeof form) => {
    setForm(next)
    setOpen(true)
  }
  return (
    <>
      {data.forecasts.length === 0 ? (
        <NoForecasts
          canAdd={data.choices.some((c) => !c.archived)}
          onAdd={() => show({})}
        />
      ) : (
        <List
          data={data}
          chosen={chosen}
          onChoose={setChosen}
          onAdd={() => show({})}
          onEdit={(edit) => show({ edit })}
        />
      )}
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={form.edit ? t.forecasts.editTitle : t.forecasts.add}
      >
        <ForecastForm
          choices={data.choices}
          {...form}
          onDone={(id, message, undo) => {
            setOpen(false)
            // What was just saved is the one to look at.
            setChosen(id)
            if (!form.edit) window.scrollTo({ top: 0 })
            notify({
              message,
              undo: undo
                ? async () => {
                    const result = await undoForecastAction(undo)
                    return result.status === 'ok'
                      ? { message: t.quickAdd.undone }
                      : { message: result.message, problem: true }
                  }
                : undefined,
            })
          }}
        />
      </Sheet>
    </>
  )
}

function NoForecasts({
  canAdd,
  onAdd,
}: {
  canAdd: boolean
  onAdd: () => void
}) {
  const { t } = useWords()

  return (
    <Card>
      <EmptyState
        icon={<ChartsIcon />}
        title={t.forecasts.emptyTitle}
        action={
          canAdd ? (
            <Button onClick={onAdd}>
              <PlusIcon />
              {t.forecasts.add}
            </Button>
          ) : (
            <ButtonLink href="/categories">{t.budgets.toCategories}</ButtonLink>
          )
        }
      >
        {canAdd ? t.forecasts.empty : t.forecasts.noCategories}
      </EmptyState>
    </Card>
  )
}

/** One large, the others in a list that opens them there. */
function List({
  data: { currency, forecasts },
  chosen,
  onChoose,
  onAdd,
  onEdit,
}: {
  data: ForecastsData
  chosen: string | null
  onChoose: (id: string) => void
  onAdd: () => void
  onEdit: (forecast: ForecastView) => void
}) {
  const { t } = useWords()

  const name = useRef<HTMLHeadingElement>(null)
  const main = forecasts.find((f) => f.id === chosen) ?? forecasts[0]
  const others = forecasts.filter((f) => f !== main)
  const open = (id: string) => {
    onChoose(id)
    // The row is gone from the list, so the reader goes on at the top, where it went.
    window.scrollTo({ top: 0 })
    name.current?.focus({ preventScroll: true })
  }
  return (
    <div className={styles.page}>
      <Card hero>
        <header className={styles.head}>
          <SpotIcon name={main.icon} tint={main.color} />
          <div>
            <h2 ref={name} tabIndex={-1}>
              {main.name}
            </h2>
            <p className={styles.about}>
              {main.category}, <Period round={main.round} />
            </p>
          </div>
          <Button variant="pill" onClick={() => onEdit(main)}>
            {t.forecasts.edit}
          </Button>
        </header>
        <Verdict forecast={main} currency={currency} />
        <ForecastChart
          // Another forecast starts without a day pointed at.
          key={main.id}
          label={t.forecasts.chart(main.name)}
          from={main.round.from as IsoDate}
          days={main.days}
          spentByDay={main.spentByDay}
          cost={main.cost}
          costName={main.comparedWith}
          likely={main.likely}
          tone={LOOKS[main.state].tone}
          finished={main.finished}
          currency={currency}
        />
        {(main.missingRate || main.estimated) && (
          <p className={styles.note}>
            {main.missingRate
              ? t.forecasts.missingRate
              : t.charts.estimatedNote}
          </p>
        )}
      </Card>
      <div className={styles.pair}>
        <Pace forecast={main} currency={currency} />
        <Purchases forecast={main} currency={currency} />
      </div>
      {main.past.length > 0 && <Past forecast={main} currency={currency} />}
      {others.length === 0 ? (
        <Button variant="ghost" onClick={onAdd} className={styles.add}>
          <PlusIcon />
          {t.forecasts.add}
        </Button>
      ) : (
        <Card
          title={t.forecasts.others}
          action={
            <Button variant="pill" onClick={onAdd}>
              <PlusIcon />
              {t.forecasts.add}
            </Button>
          }
        >
          <RowList>
            {others.map((f) => (
              <li key={f.id}>
                <Row
                  lead={<SpotIcon name={f.icon} tint={f.color} />}
                  title={f.name}
                  meta={<State state={f.state} />}
                  onClick={() => open(f.id)}
                />
              </li>
            ))}
          </RowList>
        </Card>
      )}
    </div>
  )
}

function Period({ round: { from, to } }: Pick<ForecastView, 'round'>) {
  const { formatDate } = useWords()
  return (
    <>
      <span>{formatDate(from as IsoDate)} –</span>{' '}
      <span>{formatDate(to as IsoDate)}</span>
    </>
  )
}

/** The state in words, with its icon: never by colour alone. */
function State({ state }: { state: ForecastState }) {
  const { t } = useWords()

  const { tone, icon } = LOOKS[state]
  return (
    <span className={`${styles.state} ${styles[tone]}`}>
      {icon}
      {t.forecasts.states[state]}
    </span>
  )
}

function Verdict({
  forecast,
  currency,
}: {
  forecast: ForecastView
  currency: Currency
}) {
  const { formatMoney, t } = useWords()

  const { state, finished, figure } = forecast
  // Exact once it is known; a forecast is rounded, so cents would say too much.
  const amount = formatMoney(figure, currency, {
    decimals: forecast.likely && state !== 'not_paid_off' ? 'never' : 'auto',
  })
  const word =
    state === 'not_paid_off' && !finished
      ? t.forecasts.words.over
      : t.forecasts.words[state]
  return (
    <div className={styles.verdict}>
      <State state={state} />
      <p
        className={styles.figure}
        style={{ '--ems': figureEms(amount).toFixed(2) } as CSSProperties}
      >
        <Figure text={amount} /> <span>{word}</span>
      </p>
      <Why forecast={forecast} currency={currency} />
    </div>
  )
}

/** One sentence that explains the verdict. */
function Why({
  forecast: f,
  currency,
}: {
  forecast: ForecastView
  currency: Currency
}) {
  const { formatDate, formatMoney, t } = useWords()

  const money = (minor: number) => formatMoney(minor, currency)
  const about = (minor: number) =>
    formatMoney(Math.max(0, minor), currency, { decimals: 'never' })
  const date = (day: string) => formatDate(day as IsoDate)
  const text = () => {
    if (f.finished)
      return t.forecasts.final(money(f.spent), money(f.cost), f.comparedWith)
    if (f.state === 'not_paid_off')
      return t.forecasts.reached(money(f.cost), f.comparedWith, f.days - f.day)
    if (!f.ends)
      return f.day === 0
        ? t.forecasts.startsOn(date(f.round.from))
        : t.forecasts.waits(
            daysBetween(f.round.from, f.forecastFrom),
            date(f.forecastFrom),
          )
    const { worst, best } = f.ends
    const end = date(f.round.to)
    if (f.state === 'too_close')
      return t.forecasts.close(about(best), about(-worst), end)
    return f.state === 'on_track'
      ? t.forecasts.between(about(worst), about(best), end)
      : t.forecasts.between(about(-best), about(-worst), end)
  }
  return <p className={styles.why}>{text()}</p>
}

/** So many rounds are in view; those before them are folded. */
const RECENT = 5

/** The verdicts of the finished rounds, the newest first. */
function Past({
  forecast: { past },
  currency,
}: {
  forecast: ForecastView
  currency: Currency
}) {
  const { t } = useWords()

  const list = (rounds: ForecastView['past']) => (
    <ul className={styles.rounds}>
      {rounds.map(({ round, state, figure }) => (
        <li key={round.from}>
          <span>
            <Period round={round} />
          </span>
          <State state={state} />
          <span className={styles.result}>
            <Money minor={figure} currency={currency} />{' '}
            {t.forecasts.words[state]}
          </span>
        </li>
      ))}
    </ul>
  )
  const earlier = past.slice(RECENT)
  return (
    <Card title={t.forecasts.past}>
      {list(past.slice(0, RECENT))}
      {earlier.length > 0 && (
        <Disclosure title={t.forecasts.earlier} count={earlier.length}>
          {list(earlier)}
        </Disclosure>
      )}
      {past.some((one) => one.missingRate || one.estimated) && (
        <p className={styles.note}>
          {past.some((one) => one.missingRate)
            ? t.forecasts.missingRate
            : t.charts.estimatedNote}
        </p>
      )}
    </Card>
  )
}

/** What is spent in a month beside what the cost allows. */
function Pace({
  forecast: f,
  currency,
}: {
  forecast: ForecastView
  currency: Currency
}) {
  const { formatDate, formatMoney, t } = useWords()

  const known = f.state !== 'too_early'
  const most = Math.max(f.breakEven, known ? f.pace : 0, 1)
  const aMonth = (minor: number) =>
    t.forecasts.aMonth(formatMoney(minor, currency, { decimals: 'never' }))
  const over = f.state === 'not_paid_off'
  return (
    <Card title={t.forecasts.pace}>
      <dl className={styles.bars}>
        <div className={styles[LOOKS[f.state].tone]}>
          <dt>{f.finished ? t.forecasts.youSpent : t.forecasts.youSpend}</dt>
          <dd>{known ? aMonth(f.pace) : t.forecasts.unknown}</dd>
          <Bar share={known ? f.pace / most : 0} />
        </div>
        <div>
          <dt>{t.forecasts.breakEven}</dt>
          <dd>{aMonth(f.breakEven)}</dd>
          <Bar share={f.breakEven / most} />
        </div>
      </dl>
      <p className={styles.note}>
        {!f.finished && !over
          ? t.forecasts.room(
              formatMoney(f.cost - f.spent, currency),
              f.purchases.more,
            )
          : [
              over && t.forecasts.cheaper(f.comparedWith),
              f.nextFrom
                ? t.forecasts.next(formatDate(f.nextFrom as IsoDate))
                : t.forecasts.once,
            ]
              .filter(Boolean)
              .join(' ')}
      </p>
    </Card>
  )
}

const Bar = ({ share }: { share: number }) => (
  <dd className={styles.bar} aria-hidden="true">
    <i style={{ width: `${share * 100}%` }} />
  </dd>
)

function Purchases({
  forecast: { purchases, spent },
  currency,
}: {
  forecast: ForecastView
  currency: Currency
}) {
  const { formatDate, t } = useWords()

  if (purchases.count === 0)
    return (
      <Card title={t.forecasts.purchases}>
        <p className={styles.note}>{t.forecasts.noPurchases}</p>
      </Card>
    )
  return (
    <Card
      title={t.forecasts.bought(purchases.count)}
      action={<Money minor={spent} currency={currency} />}
    >
      <RowList>
        {purchases.latest.map((p) => (
          <li key={p.id}>
            <Row
              title={p.what}
              meta={formatDate(p.date as IsoDate)}
              trail={<Money minor={p.amountMinor} currency={p.currency} />}
            />
          </li>
        ))}
      </RowList>
    </Card>
  )
}
