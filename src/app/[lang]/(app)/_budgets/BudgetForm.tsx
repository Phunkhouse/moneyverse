'use client'

import { useRef, useState, useTransition } from 'react'
import { useFocusInvalid } from '@/app/_lib/focus-invalid.ts'
import type { FormState } from '@/app/_lib/forms.ts'
import type {
  BudgetChoice,
  BudgetsData,
  MonthBudget,
} from '@/app/_lib/money.ts'
import type { BudgetsBefore } from '@/server/money/budgets.ts'
import { SEARCH_MAX_LENGTH, searchFor } from '@/server/money/search.ts'
import type { ColorName, IconName } from '@/server/money/types.ts'
import {
  AmountField,
  Banner,
  Button,
  CheckList,
  ColorPicker,
  IconPicker,
  Note,
  SearchField,
  TextField,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { deleteBudgetAction, saveBudgetAction } from './actions.ts'
import styles from './budgets.module.scss'

/** Sets up or changes a budget: its name, amount, categories and look (R-14, ADR 0021). */
export function BudgetForm({
  data,
  edit,
  first,
  onDone,
}: {
  data: BudgetsData
  edit?: MonthBudget
  /** The category a new budget starts with, and takes its name and look from. */
  first?: Pick<BudgetChoice, 'id' | 'name' | 'icon' | 'color'>
  onDone: (message: string, undo: BudgetsBefore | null) => void
}) {
  const { t, formatMonthName } = useWords()

  const [id] = useState(() => edit?.id ?? crypto.randomUUID())
  const start = edit ?? first
  const [name, setName] = useState(start?.name ?? '')
  const [amount, setAmount] = useState<number | null>(
    edit ? edit.budgetCzk / 100 : null,
  )
  const [chosen, setChosen] = useState<readonly string[]>(
    edit?.categoryIds ?? (first ? [first.id] : []),
  )
  const [icon, setIcon] = useState<IconName>(start?.icon ?? 'tag')
  const [color, setColor] = useState<ColorName>(start?.color ?? 'teal')
  const [state, setState] = useState<FormState>({ status: 'idle' })
  const [pending, startTransition] = useTransition()
  const form = useRef<HTMLFormElement>(null)
  useFocusInvalid(form, state)
  const errors = (state.status === 'error' && state.fields) || {}
  const problem =
    errors.categories ??
    (state.status === 'error' && !state.fields ? state.message : null)

  function run(action: 'save' | 'delete') {
    setState({ status: 'idle' })
    startTransition(async () => {
      const result =
        action === 'delete'
          ? await deleteBudgetAction(id)
          : await saveBudgetAction({
              id,
              name,
              // As plain text: the server parses and checks it into minor units.
              amount: String(amount ?? ''),
              icon,
              color,
              categoryIds: [...chosen],
            })
      if (result.status === 'error') return setState(result)
      onDone(
        action === 'delete'
          ? t.budgets.deleted
          : result.undo
            ? t.budgets.saved
            : t.budgets.same,
        result.undo,
      )
    })
  }

  return (
    <form
      ref={form}
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        run('save')
      }}
    >
      <TextField
        label={t.budgets.name}
        placeholder={t.budgets.namePlaceholder}
        value={name}
        onValueChange={setName}
        maxLength={80}
        autoComplete="off"
        error={errors.name}
        // A new budget from a category has its name already.
        data-autofocus={first ? undefined : ''}
      />
      <AmountField
        label={t.budgets.amount}
        hint={t.budgets.amountHint(formatMonthName(data.month))}
        value={amount}
        onValueChange={setAmount}
        autoComplete="off"
        error={errors.amount}
        data-autofocus={first ? '' : undefined}
      />
      <Categories
        data={data}
        budgetId={id}
        chosen={chosen}
        onChange={setChosen}
      />
      <IconPicker value={icon} onValueChange={setIcon} tint={color} />
      <ColorPicker value={color} onValueChange={setColor} />
      {edit && (
        <Button
          variant="danger"
          block
          onClick={() => run('delete')}
          disabled={pending}
        >
          {t.budgets.delete}
        </Button>
      )}
      <div className={styles.save}>
        {problem && <Banner tone="problem">{problem}</Banner>}
        <Button type="submit" block busy={pending}>
          {t.budgets.save}
        </Button>
      </div>
    </form>
  )
}

/** What the budget covers. Each category says when it is in another budget, before it moves here. */
function Categories({
  data,
  budgetId,
  chosen,
  onChange,
}: {
  data: BudgetsData
  budgetId: string
  chosen: readonly string[]
  onChange: (chosen: string[]) => void
}) {
  const { t } = useWords()

  const [query, setQuery] = useState('')
  const matches = searchFor(query)
  // An archived one only where it already is: elsewhere it could not be added.
  const own = data.budgeted.find((b) => b.id === budgetId)?.categoryIds
  const choices = data.choices.filter((c) => !c.archived || own?.includes(c.id))
  const inOther = (id: string) =>
    data.budgeted.find((b) => b.id !== budgetId && b.categoryIds.includes(id))
      ?.name

  const items = choices
    .filter((c) => matches([c.fullName]))
    .map((c) => {
      const main = choices.find((one) => one.id === c.parentId)
      const other = inOther(c.id)
      const mainOther = main && inOther(main.id)
      const ticked = chosen.includes(c.id)
      // It comes with its main category, unless it is in another budget itself.
      const included = !!main && chosen.includes(main.id) && !other
      const hint = () => {
        if (included) return t.budgets.withMain(main.name)
        if (ticked && other) return t.budgets.movesFrom(other)
        if (ticked && mainOther) return t.budgets.takenFrom(mainOther)
        if (other) return t.budgets.inOther(other)
        if (mainOther) return t.budgets.inOtherWith(mainOther, main.name)
        if (c.archived) return t.common.archived
        if (choices.some((one) => one.parentId === c.id))
          return t.budgets.withSubs
      }
      return {
        id: c.id,
        // On its own among what was found, so with its main one's name.
        label: query ? c.fullName : c.name,
        hint: hint(),
        icon: c.icon,
        tint: c.color,
        checked: ticked || included,
        disabled: included,
        nested: !query && !!main,
      }
    })

  return (
    <CheckList
      label={t.budgets.categories}
      items={items}
      onCheckedChange={(id, checked) =>
        onChange(checked ? [...chosen, id] : chosen.filter((one) => one !== id))
      }
    >
      {/* Enter searches nothing more, and must not save the form around it. */}
      <div
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.preventDefault()
        }}
      >
        <SearchField
          label={t.budgets.searchCategories}
          placeholder={t.budgets.searchCategories}
          value={query}
          onValueChange={setQuery}
          maxLength={SEARCH_MAX_LENGTH}
        />
      </div>
      <div role="status">
        {items.length === 0 && <Note>{t.budgets.noMatch}</Note>}
      </div>
    </CheckList>
  )
}
