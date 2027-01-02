'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { RecurringData, RecurringPayment } from '@/app/_lib/money.ts'
import type { IsoDate } from '@/ui/format.ts'
import {
  Button,
  Card,
  DateLeaf,
  DateLeafGap,
  EmptyState,
  IconButton,
  Money,
  Note,
  Row,
  RowList,
  Sheet,
} from '@/ui/kit/index.ts'
import {
  BackIcon,
  ForwardIcon,
  ListIcon,
  PlanIcon,
  PlusIcon,
} from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { endRecurringAction } from './actions.ts'
import { calendarGrid } from './calendar-grid.ts'
import { farYear, waits } from './next-up.ts'
import {
  AutomaticTag,
  Occurrences,
  RecurringAbout,
  RecurringAmount,
  sameDay,
} from './Occurrences.tsx'
import { RecurringForm } from './RecurringForm.tsx'
import styles from './recurring.module.scss'

/** Plán's calendar (R-15, R-16): the month, what waits for a tap, and the payments themselves. */
export function Calendar({ data }: { data: RecurringData }) {
  const { t, formatMonthLong, formatDayLong, formatDayShort } = useWords()

  const { data: quickAdd, notify } = useQuickAdd()
  const { today, months, occurrences } = data
  const current = today.slice(0, 7)
  const [month, setMonth] = useState(current)
  const [day, setDay] = useState<string | null>(today)
  // A new opening starts the form afresh, with a new id.
  const [form, setForm] = useState<{
    key: number
    edit?: RecurringPayment
  } | null>(null)
  const open = (edit?: RecurringPayment) =>
    setForm({ key: (form?.key ?? 0) + 1, edit })

  const index = months.indexOf(month)
  const go = (to: number) => {
    setMonth(months[to])
    setDay(months[to] === current ? today : null)
  }
  const onDay = (of: string) => occurrences.filter((o) => o.dueOn === of)
  const waiting = occurrences.filter((o) => waits(o) && o.dueOn !== day)
  const { lead, days } = calendarGrid(month)
  const totals = data.totals[month]
  const noAccounts = quickAdd?.accounts.every((a) => a.valueTracked) ?? false

  const sheet = (
    <Sheet
      open={form !== null}
      onClose={() => setForm(null)}
      title={form?.edit ? t.recurring.editTitle : t.recurring.newTitle}
    >
      {form && quickAdd && (
        <RecurringForm
          key={form.key}
          data={quickAdd}
          edit={form.edit}
          onSaved={() => {
            setForm(null)
            notify({ message: t.recurring.saved })
          }}
          onEnded={() => {
            const { id, name } = form.edit!
            setForm(null)
            notify({
              message: t.recurring.ended(name),
              undo: async () => {
                const result = await endRecurringAction(id, false)
                return result.status === 'ok'
                  ? { message: t.quickAdd.undone }
                  : { message: result.message, problem: true }
              },
            })
          }}
        />
      )}
    </Sheet>
  )

  if (data.payments.length === 0 && occurrences.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<PlanIcon />}
          title={t.recurring.emptyTitle}
          action={
            noAccounts ? undefined : (
              <Button onClick={() => open()} disabled={!quickAdd}>
                <PlusIcon />
                {t.recurring.add}
              </Button>
            )
          }
        >
          {noAccounts ? (
            <>
              {t.recurring.noAccounts}{' '}
              <Link href="/accounts">{t.quickAdd.goToAccounts}</Link>
            </>
          ) : (
            t.recurring.emptyBody
          )}
        </EmptyState>
        {sheet}
      </Card>
    )
  }

  return (
    <div className={styles.page}>
      <section className={styles.calendar}>
        <div className={styles.month}>
          <IconButton
            soft
            label={t.recurring.previous}
            disabled={index <= 0}
            onClick={() => go(index - 1)}
          >
            <BackIcon />
          </IconButton>
          <h2 aria-live="polite">{formatMonthLong(month)}</h2>
          <IconButton
            soft
            label={t.recurring.next}
            disabled={index >= months.length - 1}
            onClick={() => go(index + 1)}
          >
            <ForwardIcon />
          </IconButton>
        </div>
        <div className={styles.grid}>
          {t.recurring.weekdays.map((name) => (
            <span key={name} className={styles.weekday} aria-hidden="true">
              {name}
            </span>
          ))}
          {days.map((one, i) => {
            const items = onDay(one)
            const open = items.some(waits)
            return (
              <button
                key={one}
                type="button"
                className={[
                  styles.day,
                  one < today && styles.past,
                  one === today && styles.today,
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
                aria-pressed={one === day}
                aria-current={one === today ? 'date' : undefined}
                aria-label={[
                  formatDayLong(one as IsoDate),
                  items.length > 0 && t.recurring.dayPayments(items.length),
                  open && t.recurring.unconfirmed,
                ]
                  .filter(Boolean)
                  .join(', ')}
                onClick={() => setDay(one)}
              >
                {items.length > 0 && <i className={styles.mark} />}
                <span>{Number(one.slice(8))}</span>
                {open && <i className={styles.open} />}
              </button>
            )
          })}
        </div>
        <div className={styles.legend} aria-hidden="true">
          <span>
            <i className={styles.mark} /> {t.recurring.legend}
          </span>
          <span>
            <i className={styles.open} /> {t.recurring.unconfirmed}
          </span>
        </div>
      </section>

      <div className={styles.side}>
        {day && (
          <Card icon={<PlanIcon />} title={formatDayLong(day as IsoDate)}>
            {onDay(day).length > 0 ? (
              <Occurrences items={onDay(day)} today={today} dated={false} />
            ) : (
              <Note>{t.recurring.nothingOn}</Note>
            )}
          </Card>
        )}
        <Card icon={<ListIcon />} title={formatMonthLong(month)}>
          <dl className={styles.totals}>
            <div>
              <dt>{t.recurring.out}</dt>
              <dd>
                <Money
                  figure
                  minor={-totals.out}
                  currency={data.currency}
                  estimated={totals.estimated}
                />
              </dd>
            </div>
            <div>
              <dt>{t.recurring.income}</dt>
              <dd>
                <Money
                  figure
                  minor={totals.income}
                  currency={data.currency}
                  tone="signed"
                  signed={totals.income > 0}
                  estimated={totals.estimated}
                />
              </dd>
            </div>
          </dl>
          {totals.missingRate && <Note>{t.recurring.missingRate}</Note>}
        </Card>
        {waiting.length > 0 && (
          <Card icon={<PlanIcon />} title={t.recurring.waiting}>
            <Occurrences items={waiting} today={today} />
          </Card>
        )}
        <Card
          icon={<ListIcon />}
          title={t.recurring.all}
          action={
            <Button
              variant="pill"
              onClick={() => open()}
              disabled={!quickAdd || noAccounts}
            >
              <PlusIcon />
              {t.recurring.add}
            </Button>
          }
        >
          {data.payments.length === 0 ? (
            <Note>{t.recurring.emptyTitle}</Note>
          ) : (
            <RowList>
              {data.payments.map((payment, i) => {
                const same = sameDay(
                  data.payments[i - 1]?.nextOn,
                  payment.nextOn,
                )
                return (
                  <li
                    key={payment.id}
                    className={same ? styles.same : undefined}
                  >
                    <Row
                      lead={
                        same ? (
                          <DateLeafGap />
                        ) : (
                          <DateLeaf
                            day={payment.nextOn as IsoDate}
                            attention={payment.waiting}
                          />
                        )
                      }
                      title={
                        <span className={styles.name}>
                          {payment.name}
                          {payment.automaticAt !== null && (
                            <AutomaticTag at={payment.automaticAt} />
                          )}
                        </span>
                      }
                      meta={
                        <RecurringAbout
                          of={payment}
                          date={(payment.nextOn < today
                            ? t.recurring.dueOn
                            : t.recurring.nextOn)(
                            formatDayShort(
                              payment.nextOn as IsoDate,
                              today as IsoDate,
                            ),
                          )}
                          year={farYear(payment.nextOn, today)}
                        />
                      }
                      trail={<RecurringAmount of={payment} />}
                      onClick={() => open(payment)}
                    />
                  </li>
                )
              })}
            </RowList>
          )}
        </Card>
      </div>
      {sheet}
    </div>
  )
}
