'use client'

import { useState, type ComponentProps } from 'react'
import type { BudgetsData } from '@/app/_lib/money.ts'

import {
  Button,
  Card,
  EmptyState,
  Money,
  Row,
  RowList,
  Sheet,
  SpotIcon,
} from '@/ui/kit/index.ts'
import { ListIcon, PlanIcon, PlusIcon, TagIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { undoBudgetsAction } from './actions.ts'
import { BudgetForm } from './BudgetForm.tsx'
import { BudgetLine, BudgetNotes, BudgetSummary } from './BudgetParts.tsx'
import styles from './budgets.module.scss'

/** Plán's budgets (R-14, ADR 0021): the total, a line per budget, and the sheet that sets one. */
export function Budgets({
  data,
  period,
}: {
  data: BudgetsData
  /** The month's days, when it is not a calendar one. */
  period: string | null
}) {
  const { formatMonthName, t, formatMoney } = useWords()

  const { notify } = useQuickAdd()
  // What the sheet opens on: a budget, or a new one, maybe from a category. Kept while it closes.
  const [form, setForm] = useState<
    Pick<ComponentProps<typeof BudgetForm>, 'edit' | 'first'>
  >({})
  const [open, setOpen] = useState(false)
  const show = (next: typeof form) => {
    setForm(next)
    setOpen(true)
  }
  const month = formatMonthName(data.month)
  const add = (
    <span className={styles.add}>
      <PlusIcon />
      {t.budgets.add}
    </span>
  )
  return (
    <div className={styles.page}>
      <Card hero title={t.budgets.summary(month)} icon={<PlanIcon />}>
        {period && <p className={styles.muted}>{period}</p>}
        {data.total ? (
          <BudgetSummary total={data.total} data={data} />
        ) : (
          <EmptyState
            icon={<PlanIcon />}
            title={t.budgets.emptyTitle}
            action={<Button onClick={() => show({})}>{add}</Button>}
          >
            {t.budgets.emptyBody}
          </EmptyState>
        )}
        <BudgetNotes data={data} />
      </Card>
      {data.budgeted.length > 0 && (
        <Card
          icon={<TagIcon />}
          title={t.budgets.open}
          action={
            <Button variant="ghost" onClick={() => show({})}>
              {add}
            </Button>
          }
        >
          <ul className={styles.list}>
            {data.budgeted.map((budget) => (
              <li key={budget.id}>
                <button
                  type="button"
                  className={styles.row}
                  onClick={() => show({ edit: budget })}
                >
                  <BudgetLine
                    budget={budget}
                    currency={data.currency}
                    monthPercent={data.monthPercent}
                    covers
                  />
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.muted}>{t.budgets.hint}</p>
        </Card>
      )}
      {data.others.length > 0 && (
        <Card icon={<ListIcon />} title={t.budgets.without}>
          <p className={styles.muted}>
            {t.budgets.withoutSpent(formatMoney(data.other, data.currency))}
          </p>
          <RowList>
            {data.others.map((c) => (
              <li key={c.id}>
                <Row
                  lead={<SpotIcon name={c.icon} tint={c.color} />}
                  title={c.name}
                  meta={
                    c.archived
                      ? t.common.archived
                      : c.partly
                        ? t.budgets.partly
                        : t.budgets.addTo
                  }
                  trail={<Money minor={c.spent} currency={data.currency} />}
                  onClick={c.archived ? undefined : () => show({ first: c })}
                />
              </li>
            ))}
          </RowList>
        </Card>
      )}
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={form.edit ? t.budgets.editTitle : t.budgets.addTitle}
      >
        <BudgetForm
          data={data}
          {...form}
          onDone={(message, undo) => {
            setOpen(false)
            notify({
              message,
              undo: undo
                ? async () => {
                    const result = await undoBudgetsAction(undo)
                    return result.status === 'ok'
                      ? { message: t.quickAdd.undone }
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
