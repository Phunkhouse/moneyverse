'use client'

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react'
import { useFocusInvalid } from '@/app/_lib/focus-invalid.ts'
import type { FormState } from '@/app/_lib/forms.ts'
import {
  Banner,
  Button,
  Card,
  Disclosure,
  Note,
  Row,
  RowList,
  Segmented,
  Select,
  Sheet,
  SpotIcon,
  TextField,
} from '@/ui/kit/index.ts'
import { useWords } from '#words'
import {
  type ColorName,
  DEFAULT_CATEGORY_ICON,
  type IconName,
} from '@/server/money/types.ts'
import { CategoryLook } from '../../_category/CategoryLook.tsx'
import { HeaderAddButton } from '../../_shell/HeaderAddButton.tsx'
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
  /** With its main category's name. */
  fullName: string
  icon: IconName
  /** What it shows in, and the one chosen for it, if any (ADR 0019). */
  color: ColorName
  ownColor: ColorName | null
  parentId: string | null
  /** Also when only its main category is. */
  archived: boolean
}

/** A category another one can go under. */
type Main = Pick<Category, 'id' | 'kind' | 'name' | 'icon' | 'color'>

const idle: FormState = { status: 'idle' }

/** The top bar's button and its sheet. */
export function AddCategory({ mains }: { mains: Main[] }) {
  const { t } = useWords()

  const [open, setOpen] = useState(false)
  return (
    <>
      <HeaderAddButton label={t.categories.add} onClick={() => setOpen(true)} />
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t.categories.addTitle}
      >
        <AddForm mains={mains} onDone={() => setOpen(false)} />
      </Sheet>
    </>
  )
}

export function Categories({ categories }: { categories: Category[] }) {
  const { t } = useWords()

  const [editing, setEditing] = useState<Category | null>(null)
  const archived = categories.filter((c) => c.archived)
  const row = (category: Category) => (
    <Row
      raised
      lead={<SpotIcon name={category.icon} tint={category.color} />}
      title={category.name}
      onClick={() => setEditing(category)}
    />
  )
  return (
    <>
      <div className={styles.columns}>
        {(['expense', 'income'] as const).map((kind) => {
          const list = categories.filter((c) => c.kind === kind && !c.archived)
          return (
            <Card
              key={kind}
              tint={KIND_TINT[kind]}
              title={t.categories[kind]}
              action={list.length > 0 && list.length}
            >
              {list.length === 0 ? (
                <Note>
                  {kind === 'expense'
                    ? t.categories.emptyExpense
                    : t.categories.emptyIncome}
                </Note>
              ) : (
                <RowList tinted>
                  {list
                    .filter((c) => !c.parentId)
                    .map((main) => {
                      const subs = list.filter((c) => c.parentId === main.id)
                      return (
                        <li key={main.id}>
                          {row(main)}
                          {subs.length > 0 && (
                            <div className={styles.subs}>
                              <RowList tinted>
                                {subs.map((sub) => (
                                  <li key={sub.id}>{row(sub)}</li>
                                ))}
                              </RowList>
                            </div>
                          )}
                        </li>
                      )
                    })}
                </RowList>
              )}
            </Card>
          )
        })}
      </div>
      {archived.length > 0 && (
        <Card>
          <Disclosure title={t.common.archived} count={archived.length}>
            <RowList>
              {archived.map((category) => (
                <li key={category.id}>
                  <Row
                    lead={
                      <SpotIcon name={category.icon} tint={category.color} />
                    }
                    title={category.fullName}
                    meta={t.categories[category.kind]}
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
        title={t.categories.editTitle}
      >
        {editing && (
          <EditForm
            category={editing}
            categories={categories}
            onDone={() => setEditing(null)}
          />
        )}
      </Sheet>
    </>
  )
}

/** Closes after a save, or goes to the wrong field; returns the form's ref. */
function useOutcome(state: FormState, onDone: () => void) {
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (state.status === 'ok') onDone()
  }, [state, onDone])
  useFocusInvalid(form, state)
  return form
}

/**
 * Which main category it goes under. React resets a form after its action, and a select to the option
 * it began with, so after a problem a new one begins with what was sent (as in the account form).
 */
function ParentSelect({
  mains,
  initial = '',
  state,
  onValueChange,
}: {
  mains: Pick<Category, 'id' | 'name'>[]
  initial?: string
  state: FormState
  onValueChange?: (value: string) => void
}) {
  const { t } = useWords()

  const sent = state.status === 'error' ? state.values?.parentId : undefined
  return (
    <Select
      key={sent}
      label={t.categories.parent}
      name="parentId"
      defaultValue={sent ?? initial}
      onValueChange={onValueChange}
      options={[
        { value: '', label: t.categories.noParent },
        ...mains.map((c) => ({ value: c.id, label: c.name })),
      ]}
    />
  )
}

function AddForm({ mains, onDone }: { mains: Main[]; onDone: () => void }) {
  const { t } = useWords()

  const [state, action, pending] = useActionState(createCategoryAction, idle)
  const [kind, setKind] = useState<Kind>('expense')
  const [parentId, setParentId] = useState('')
  const choices = mains.filter((c) => c.kind === kind)
  // Follows the main category, or the kind, until one is chosen.
  const [chosen, setChosen] = useState<IconName | null>(null)
  const main = choices.find((c) => c.id === parentId)
  const icon = chosen ?? main?.icon ?? DEFAULT_CATEGORY_ICON[kind]
  const [color, setColor] = useState<ColorName | null>(null)
  const form = useOutcome(state, onDone)
  return (
    <form ref={form} action={action} className={styles.form} noValidate>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="icon" value={icon} />
      <input type="hidden" name="color" value={color ?? ''} />
      <Segmented
        label={t.categories.kind}
        value={kind}
        onChange={(next) => {
          setKind(next)
          setParentId('')
        }}
        options={[
          { value: 'expense', label: t.categories.expense },
          { value: 'income', label: t.categories.income },
        ]}
      />
      <TextField
        label={t.categories.name}
        name="name"
        placeholder={t.categories.namePlaceholder}
        defaultValue={state.status === 'error' ? state.values?.name : undefined}
        maxLength={80}
        autoComplete="off"
        data-autofocus
        error={state.status === 'error' ? state.fields?.name : undefined}
      />
      {choices.length > 0 && (
        <ParentSelect
          // Another kind has other main categories.
          key={kind}
          mains={choices}
          state={state}
          onValueChange={setParentId}
        />
      )}
      <CategoryLook
        icon={icon}
        color={color}
        main={main}
        onIconChange={setChosen}
        onColorChange={setColor}
      />
      <div className={styles.foot}>
        {state.status === 'error' && !state.fields && (
          <Banner tone="problem">{state.message}</Banner>
        )}
        <Button type="submit" block busy={pending}>
          {t.common.save}
        </Button>
      </div>
    </form>
  )
}

function EditForm({
  category,
  categories,
  onDone,
}: {
  category: Category
  categories: Category[]
  onDone: () => void
}) {
  const { t } = useWords()

  const [state, action, pending] = useActionState(editCategoryAction, idle)
  const [icon, setIcon] = useState(category.icon)
  const [color, setColor] = useState(category.ownColor)
  const [parentId, setParentId] = useState(category.parentId ?? '')
  const subs = categories.filter((c) => c.parentId === category.id)
  const main = categories.find((c) => c.id === category.parentId)
  // An archived main category takes no others, but one already there may stay.
  const mains = categories.filter(
    (c) =>
      c.kind === category.kind &&
      !c.parentId &&
      c.id !== category.id &&
      (!c.archived || c === main),
  )
  const goingToo = subs.filter((c) => !c.archived).length
  const [confirming, setConfirming] = useState(false)
  const [archiving, startArchiving] = useTransition()
  const [archiveError, setArchiveError] = useState<string | null>(null)
  const form = useOutcome(state, onDone)
  const archive = () =>
    startArchiving(async () => {
      const result = await setCategoryArchivedAction(
        category.id,
        !category.archived,
      )
      if (result.status === 'error') setArchiveError(result.message)
      else onDone()
    })
  return (
    <form ref={form} action={action} className={styles.form} noValidate>
      <input type="hidden" name="id" value={category.id} />
      <input type="hidden" name="icon" value={icon} />
      <input type="hidden" name="color" value={color ?? ''} />
      <TextField
        label={t.categories.name}
        name="name"
        defaultValue={
          (state.status === 'error' ? state.values?.name : undefined) ??
          category.name
        }
        maxLength={80}
        autoComplete="off"
        error={state.status === 'error' ? state.fields?.name : undefined}
      />
      {subs.length === 0 && mains.length > 0 && (
        <ParentSelect
          mains={mains}
          initial={category.parentId ?? ''}
          state={state}
          onValueChange={setParentId}
        />
      )}
      <CategoryLook
        icon={icon}
        color={color}
        main={categories.find((c) => c.id === parentId)}
        onIconChange={setIcon}
        onColorChange={setColor}
      />
      <Note>
        {category.kind === 'expense'
          ? t.categories.expense
          : t.categories.income}
        . {t.categories.kindFixed}
        {subs.length > 0 && ` ${t.categories.hasSubcategories}`}
      </Note>
      {archiveError && <Banner tone="problem">{archiveError}</Banner>}
      {main?.archived ? (
        <Note>{t.categories.archivedWith(main.name)}</Note>
      ) : confirming ? (
        <>
          <Banner tone="attention">{t.categories.archiveAll(goingToo)}</Banner>
          <Button variant="ghost" block busy={archiving} onClick={archive}>
            {t.categories.archiveAllConfirm}
          </Button>
        </>
      ) : (
        <Button
          variant="ghost"
          block
          busy={archiving}
          onClick={() =>
            category.archived || goingToo === 0
              ? archive()
              : setConfirming(true)
          }
        >
          {category.archived ? t.common.unarchive : t.common.archive}
        </Button>
      )}
      <div className={styles.foot}>
        {state.status === 'error' && !state.fields && (
          <Banner tone="problem">{state.message}</Banner>
        )}
        <Button type="submit" block busy={pending}>
          {t.common.save}
        </Button>
      </div>
    </form>
  )
}
