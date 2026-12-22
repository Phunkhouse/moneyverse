'use client'

import { useState, useTransition } from 'react'
import type { BudgetPart, BudgetsData } from '@/app/_lib/money.ts'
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
                {budget.parts.length > 0 && (
                  <Parts
                    main={budget.id}
                    parts={budget.parts}
                    data={data}
                    onEdit={edit}
                  />
                )}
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
                  meta={
                    c.archived
                      ? cs.common.archived
                      : c.partly
                        ? cs.budgets.partly
                        : cs.budgets.setOne
                  }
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

/** What a main category's budget is spent on, with the limits inside it (ADR 0015). */
function Parts({
  main,
  parts,
  data,
  onEdit,
}: {
  main: string
  parts: BudgetPart[]
  data: BudgetsData
  onEdit: (id: string) => void
}) {
  return (
    <ul className={styles.parts}>
      {parts.map((part) => {
        const line = part.budget ? (
          <BudgetLine
            budget={{
              id: part.id,
              name: part.name,
              icon: part.icon,
              ...part.budget,
            }}
            currency={data.currency}
            monthPercent={data.monthPercent}
          />
        ) : (
          <>
            <SpotIcon name={part.icon} />
            <span className={styles.plain}>
              <span className={styles.name}>
                <span>{part.id === main ? cs.charts.direct : part.name}</span>
              </span>
              <span className={styles.amounts}>
                {formatMoney(part.spent, data.currency, { decimals: 'never' })}
                {part.id !== main && (
                  <small>
                    {' '}
                    {part.archived ? cs.common.archived : cs.budgets.noLimit}
                  </small>
                )}
              </span>
            </span>
          </>
        )
        return (
          <li key={part.id}>
            {/* What went straight to the main category, or an archived one, takes no limit. */}
            {part.id === main || part.archived ? (
              <div className={styles.row}>{line}</div>
            ) : (
              <button
                type="button"
                className={styles.row}
                onClick={() => onEdit(part.id)}
              >
                {line}
              </button>
            )}
          </li>
        )
      })}
    </ul>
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
  const { fields } = data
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
          <li key={c.id} className={c.isPart ? styles.part : undefined}>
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
