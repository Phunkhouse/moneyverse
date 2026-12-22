'use client'

import { useState, useTransition } from 'react'
import type { BudgetsData } from '@/app/_lib/money.ts'
import { formatMoney, formatMonthName } from '@/ui/format.ts'
import {
  AmountField,
  Banner,
  Button,
  Card,
  EmptyState,
  Money,
  Row,
  RowList,
  Sheet,
  SpotIcon,
} from '@/ui/kit/index.ts'
import { ListIcon, PlanIcon, TagIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import {
  saveBudgetsAction,
  undoBudgetsAction,
  type BudgetsUndo,
} from './actions.ts'
import { BudgetLine, BudgetNotes, BudgetSummary } from './BudgetParts.tsx'
import styles from './budgets.module.scss'

/** Plán's budgets (R-14): the total, a line per category, and the sheet that sets them. */
export function Budgets({
  data,
  period,
}: {
  data: BudgetsData
  /** The month's days, when it is not a calendar one. */
  period: string | null
}) {
  const { notify } = useQuickAdd()
  const [open, setOpen] = useState(false)
  // The category the sheet opens on; the first one by default.
  const [focus, setFocus] = useState<string | null>(null)
  const edit = (id: string | null) => {
    setFocus(id)
    setOpen(true)
  }
  const month = formatMonthName(data.month)
  return (
    <div className={styles.page}>
      <Card hero title={cs.budgets.summary(month)} icon={<PlanIcon />}>
        {period && <p className={styles.muted}>{period}</p>}
        {data.total ? (
          <BudgetSummary total={data.total} data={data} />
        ) : (
          <EmptyState
            icon={<PlanIcon />}
            title={cs.budgets.emptyTitle}
            action={
              <Button onClick={() => edit(null)}>{cs.budgets.set}</Button>
            }
          >
            {cs.budgets.emptyBody}
          </EmptyState>
        )}
        <BudgetNotes data={data} />
      </Card>
      {data.budgeted.length > 0 && (
        <Card
          icon={<TagIcon />}
          title={cs.budgets.byCategory}
          action={
            <Button
              variant="ghost"
              onClick={() => edit(null)}
              aria-label={cs.budgets.editAll}
            >
              {cs.common.edit}
            </Button>
          }
        >
          <ul className={styles.list}>
            {data.budgeted.map((budget) => (
              <li key={budget.id}>
                <button
                  type="button"
                  className={styles.row}
                  onClick={() => edit(budget.id)}
                >
                  <BudgetLine
                    budget={budget}
                    currency={data.currency}
                    monthPercent={data.monthPercent}
                  />
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.muted}>{cs.budgets.hint}</p>
        </Card>
      )}
      {data.others.length > 0 && (
        <Card icon={<ListIcon />} title={cs.budgets.without}>
          <p className={styles.muted}>
            {cs.budgets.withoutSpent(formatMoney(data.other, data.currency))}
          </p>
          <RowList>
            {data.others.map((c) => (
              <li key={c.id}>
                <Row
                  lead={<SpotIcon name={c.icon} />}
                  title={c.name}
                  meta={c.archived ? cs.common.archived : cs.budgets.setOne}
                  trail={<Money minor={c.spent} currency={data.currency} />}
                  onClick={c.archived ? undefined : () => edit(c.id)}
                />
              </li>
            ))}
          </RowList>
        </Card>
      )}
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={cs.budgets.editTitle}
      >
        <BudgetsForm
          data={data}
          focus={focus}
          onSaved={(undo) => {
            setOpen(false)
            notify({
              message:
                undo.before.length > 0 ? cs.budgets.saved : cs.budgets.same,
              undo:
                undo.before.length > 0
                  ? async () => {
                      const result = await undoBudgetsAction(undo)
                      return result.status === 'ok'
                        ? { message: cs.quickAdd.undone }
                        : { message: result.message, problem: true }
                    }
                  : undefined,
            })
          }}
        />
      </Sheet>
    </div>
  )
}

function BudgetsForm({
  data,
  focus,
  onSaved,
}: {
  data: BudgetsData
  focus: string | null
  onSaved: (undo: BudgetsUndo) => void
}) {
  const fields = [
    ...data.budgeted,
    ...data.others
      .filter((c) => !c.archived)
      .map((c) => ({ ...c, budgetCzk: 0 })),
  ]
  // Only what was typed is sent, so a budget changed elsewhere meanwhile stays.
  const [typed, setTyped] = useState<Record<string, number | null>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const first = focus ?? fields[0]?.id

  function save() {
    setMessage(null)
    startTransition(async () => {
      const result = await saveBudgetsAction(
        // As plain text: the server parses and checks it into minor units.
        Object.entries(typed).map(([categoryId, value]) => ({
          categoryId,
          value: String(value ?? ''),
        })),
      )
      if (result.status === 'error') {
        setErrors(result.fields ?? {})
        setMessage(result.fields ? null : result.message)
        return
      }
      onSaved(result.undo)
    })
  }

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <p className={styles.muted}>
        {cs.budgets.intro(formatMonthName(data.month))}
      </p>
      <ul className={styles.fields}>
        {fields.map((c) => (
          <li key={c.id}>
            <SpotIcon name={c.icon} />
            <AmountField
              inline
              className={styles.field}
              label={c.name}
              hint={cs.budgets.spentSoFar(formatMoney(c.spentCzk, 'CZK'))}
              error={errors[c.id]}
              autoComplete="off"
              placeholder={cs.budgets.none}
              value={
                c.id in typed
                  ? typed[c.id]
                  : c.budgetCzk > 0
                    ? c.budgetCzk / 100
                    : null
              }
              onValueChange={(next) =>
                setTyped((all) => ({ ...all, [c.id]: next }))
              }
              data-autofocus={c.id === first ? '' : undefined}
            />
          </li>
        ))}
      </ul>
      {message && <Banner tone="problem">{message}</Banner>}
      <div className={styles.save}>
        <Button type="submit" block busy={pending}>
          {cs.budgets.save}
        </Button>
      </div>
    </form>
  )
}
