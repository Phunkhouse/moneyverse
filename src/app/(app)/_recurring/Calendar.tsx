'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { RecurringData, RecurringPayment } from '@/app/_lib/money.ts'
import {
  formatDayLong,
  formatDayMonth,
  formatMonthLong,
  type IsoDate,
} from '@/ui/format.ts'
import {
  Button,
  Card,
  EmptyState,
  IconButton,
  Money,
  Note,
  Row,
  RowList,
  Sheet,
} from '@/ui/kit/index.ts'
import { BackIcon, ForwardIcon, ListIcon, PlanIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { endRecurringAction } from './actions.ts'
import { calendarGrid } from './calendar-grid.ts'
import { Occurrences, RecurringAmount, RecurringIcon } from './Occurrences.tsx'
import { RecurringForm } from './RecurringForm.tsx'
import styles from './recurring.module.scss'

/** Plán's calendar (R-15, R-16): the month, what waits for a tap, and the payments themselves. */
export function Calendar({ data }: { data: RecurringData }) {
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
  const waiting = occurrences.filter(
    (o) => o.state === 'due' && o.dueOn !== day,
  )
  const { lead, days } = calendarGrid(month)
  const totals = data.totals[month]
  const noAccounts = quickAdd?.accounts.every((a) => a.valueTracked) ?? false

  const sheet = (
    <Sheet
      open={form !== null}
      onClose={() => setForm(null)}
      title={form?.edit ? cs.recurring.editTitle : cs.recurring.newTitle}
    >
      {form && quickAdd && (
        <RecurringForm
          key={form.key}
          data={quickAdd}
          edit={form.edit}
          onSaved={() => {
            setForm(null)
            notify({ message: cs.recurring.saved })
          }}
          onEnded={() => {
            const { id, name } = form.edit!
            setForm(null)
            notify({
              message: cs.recurring.ended(name),
              undo: async () => {
                const result = await endRecurringAction(id, false)
                return result.status === 'ok'
                  ? { message: cs.quickAdd.undone }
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
          title={cs.recurring.emptyTitle}
          action={
            noAccounts ? undefined : (
              <Button onClick={() => open()} disabled={!quickAdd}>
                {cs.recurring.add}
              </Button>
            )
          }
        >
          {noAccounts ? (
            <>
              {cs.recurring.noAccounts}{' '}
              <Link href="/ucty">{cs.quickAdd.goToAccounts}</Link>
            </>
          ) : (
            cs.recurring.emptyBody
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
            label={cs.recurring.previous}
            disabled={index <= 0}
            onClick={() => go(index - 1)}
          >
            <BackIcon />
          </IconButton>
          <h2 aria-live="polite">{formatMonthLong(month)}</h2>
          <IconButton
            label={cs.recurring.next}
            disabled={index >= months.length - 1}
            onClick={() => go(index + 1)}
          >
            <ForwardIcon />
          </IconButton>
        </div>
        <div className={styles.grid}>
          {cs.recurring.weekdays.map((name) => (
            <span key={name} className={styles.weekday} aria-hidden="true">
              {name}
            </span>
          ))}
          {days.map((one, i) => {
            const items = onDay(one)
            const open = items.some((o) => o.state === 'due')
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
                  items.length > 0 && cs.recurring.dayPayments(items.length),
                  open && cs.recurring.unconfirmed,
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
            <i className={styles.mark} /> {cs.recurring.legend}
          </span>
          <span>
            <i className={styles.open} /> {cs.recurring.unconfirmed}
          </span>
        </div>
      </section>

      <div className={styles.side}>
        {day && (
          <Card icon={<PlanIcon />} title={formatDayLong(day as IsoDate)}>
            {onDay(day).length > 0 ? (
              <Occurrences items={onDay(day)} today={today} dated={false} />
            ) : (
              <Note>{cs.recurring.nothingOn}</Note>
            )}
          </Card>
        )}
        <Card icon={<ListIcon />} title={formatMonthLong(month)}>
          <dl className={styles.totals}>
            <div>
              <dt>{cs.recurring.out}</dt>
              <dd>
                <Money
                  minor={-totals.out}
                  currency={data.currency}
                  estimated={totals.estimated}
                />
              </dd>
            </div>
            <div>
              <dt>{cs.recurring.income}</dt>
              <dd>
                <Money
                  minor={totals.income}
                  currency={data.currency}
                  tone="signed"
                  signed={totals.income > 0}
                  estimated={totals.estimated}
                />
              </dd>
            </div>
          </dl>
          {totals.missingRate && <Note>{cs.recurring.missingRate}</Note>}
        </Card>
        {waiting.length > 0 && (
          <Card icon={<PlanIcon />} title={cs.recurring.waiting}>
            <Occurrences items={waiting} today={today} />
          </Card>
        )}
        <Card
          icon={<ListIcon />}
          title={cs.recurring.all}
          action={
            <Button
              variant="ghost"
              onClick={() => open()}
              disabled={!quickAdd || noAccounts}
            >
              {cs.recurring.add}
            </Button>
          }
        >
          {data.payments.length === 0 ? (
            <Note>{cs.recurring.emptyTitle}</Note>
          ) : (
            <RowList>
              {data.payments.map((payment) => (
                <li key={payment.id}>
                  <Row
                    lead={<RecurringIcon of={payment} />}
                    title={payment.name}
                    meta={
                      <>
                        {cs.recurring.every[payment.everyMonths]} ·{' '}
                        {/* The target alone: both names do not fit a phone. */}
                        {payment.toAccountName
                          ? `→ ${payment.toAccountName}`
                          : payment.accountName}
                        <br />
                        {(payment.nextOn < today
                          ? cs.recurring.dueOn
                          : cs.recurring.nextOn)(
                          formatDayMonth(payment.nextOn as IsoDate),
                        )}
                      </>
                    }
                    trail={<RecurringAmount of={payment} />}
                    onClick={() => open(payment)}
                  />
                </li>
              ))}
            </RowList>
          )}
        </Card>
      </div>
      {sheet}
    </div>
  )
}
