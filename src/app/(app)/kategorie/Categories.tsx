'use client'

import { useActionState, useEffect, useState, useTransition } from 'react'
import type { FormState } from '@/app/_lib/forms.ts'
import {
  Banner,
  Button,
  Card,
  Disclosure,
  IconPicker,
  Note,
  Row,
  RowList,
  Segmented,
  Sheet,
  SpotIcon,
  TextField,
} from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import {
  DEFAULT_CATEGORY_ICON,
  type CategoryIcon,
} from '@/server/money/types.ts'
import { HeaderAddButton } from '../_shell/HeaderAddButton.tsx'
import {
  createCategoryAction,
  editCategoryAction,
  setCategoryArchivedAction,
} from './actions.ts'
import styles from './categories.module.scss'
import { KIND_TINT } from './tint.ts'

type Kind = 'expense' | 'income'
type Category = {
  id: string
  kind: Kind
  name: string
  icon: CategoryIcon
  archived: boolean
}

const idle: FormState = { status: 'idle' }

/** The top bar's button and its sheet. */
export function AddCategory() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <HeaderAddButton
        label={cs.categories.add}
        onClick={() => setOpen(true)}
      />
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={cs.categories.addTitle}
      >
        <AddForm onDone={() => setOpen(false)} />
      </Sheet>
    </>
  )
}

export function Categories({ categories }: { categories: Category[] }) {
  const [editing, setEditing] = useState<Category | null>(null)
  const archived = categories.filter((c) => c.archived)
  return (
    <>
      <div className={styles.columns}>
        {(['expense', 'income'] as const).map((kind) => {
          const list = categories.filter((c) => c.kind === kind && !c.archived)
          return (
            <Card
              key={kind}
              tint={KIND_TINT[kind]}
              title={cs.categories[kind]}
              action={list.length > 0 && list.length}
            >
              {list.length === 0 ? (
                <Note>
                  {kind === 'expense'
                    ? cs.categories.emptyExpense
                    : cs.categories.emptyIncome}
                </Note>
              ) : (
                <RowList tinted>
                  {list.map((category) => (
                    <li key={category.id}>
                      <Row
                        raised
                        lead={<SpotIcon name={category.icon} />}
                        title={category.name}
                        onClick={() => setEditing(category)}
                      />
                    </li>
                  ))}
                </RowList>
              )}
            </Card>
          )
        })}
      </div>
      {archived.length > 0 && (
        <Card>
          <Disclosure title={cs.common.archived} count={archived.length}>
            <RowList>
              {archived.map((category) => (
                <li key={category.id}>
                  <Row
                    lead={<SpotIcon name={category.icon} />}
                    title={category.name}
                    meta={cs.categories[category.kind]}
                    onClick={() => setEditing(category)}
                  />
                </li>
              ))}
            </RowList>
          </Disclosure>
        </Card>
      )}
      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={cs.categories.editTitle}
      >
        {editing && (
          <EditForm category={editing} onDone={() => setEditing(null)} />
        )}
      </Sheet>
    </>
  )
}

function useDone(state: FormState, onDone: () => void) {
  useEffect(() => {
    if (state.status === 'ok') onDone()
  }, [state, onDone])
}

function AddForm({ onDone }: { onDone: () => void }) {
  const [state, action, pending] = useActionState(createCategoryAction, idle)
  const [kind, setKind] = useState<Kind>('expense')
  // Follows the kind until one is chosen.
  const [chosen, setChosen] = useState<CategoryIcon | null>(null)
  const icon = chosen ?? DEFAULT_CATEGORY_ICON[kind]
  useDone(state, onDone)
  return (
    <form action={action} className={styles.form} noValidate>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="icon" value={icon} />
      <Segmented
        label={cs.categories.kind}
        value={kind}
        onChange={setKind}
        options={[
          { value: 'expense', label: cs.categories.expense },
          { value: 'income', label: cs.categories.income },
        ]}
      />
      <TextField
        label={cs.categories.name}
        name="name"
        placeholder={cs.categories.namePlaceholder}
        defaultValue={state.status === 'error' ? state.values?.name : undefined}
        maxLength={80}
        autoComplete="off"
        data-autofocus
        error={state.status === 'error' ? state.fields?.name : undefined}
      />
      <IconPicker value={icon} onValueChange={setChosen} />
      {state.status === 'error' && !state.fields && (
        <Banner tone="problem">{state.message}</Banner>
      )}
      <Button type="submit" block busy={pending}>
        {cs.common.save}
      </Button>
    </form>
  )
}

function EditForm({
  category,
  onDone,
}: {
  category: Category
  onDone: () => void
}) {
  const [state, action, pending] = useActionState(editCategoryAction, idle)
  const [icon, setIcon] = useState(category.icon)
  const [archiving, startArchiving] = useTransition()
  const [archiveError, setArchiveError] = useState<string | null>(null)
  useDone(state, onDone)
  return (
    <form action={action} className={styles.form} noValidate>
      <input type="hidden" name="id" value={category.id} />
      <input type="hidden" name="icon" value={icon} />
      <TextField
        label={cs.categories.name}
        name="name"
        defaultValue={
          (state.status === 'error' ? state.values?.name : undefined) ??
          category.name
        }
        maxLength={80}
        autoComplete="off"
        error={state.status === 'error' ? state.fields?.name : undefined}
      />
      <IconPicker value={icon} onValueChange={setIcon} />
      <Note>
        {category.kind === 'expense'
          ? cs.categories.expense
          : cs.categories.income}
        . {cs.categories.kindFixed}
      </Note>
      {state.status === 'error' && !state.fields && (
        <Banner tone="problem">{state.message}</Banner>
      )}
      {archiveError && <Banner tone="problem">{archiveError}</Banner>}
      <Button type="submit" block busy={pending}>
        {cs.common.save}
      </Button>
      <Button
        variant="ghost"
        block
        busy={archiving}
        onClick={() =>
          startArchiving(async () => {
            const result = await setCategoryArchivedAction(
              category.id,
              !category.archived,
            )
            if (result.status === 'error') setArchiveError(result.message)
            else onDone()
          })
        }
      >
        {category.archived ? cs.common.unarchive : cs.common.archive}
      </Button>
    </form>
  )
}
