'use client'

import { unstable_rethrow } from 'next/navigation'
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
  type Ref,
} from 'react'
import { flushSync } from 'react-dom'
import {
  findCategories,
  groupCategories,
  hasCategory,
  shortNames,
} from '@/app/_lib/category-choices.ts'
import type { QuickAddData } from '@/app/_lib/money.ts'
import { SEARCH_MAX_LENGTH } from '@/server/money/search.ts'
import {
  type ColorName,
  DEFAULT_CATEGORY_ICON,
  type IconName,
} from '@/server/money/types.ts'
import {
  ActionChip,
  Banner,
  Button,
  IconButton,
  Note,
  SearchField,
  Select,
  Sheet,
  SpotIcon,
  TextField,
  useWide,
} from '@/ui/kit/index.ts'
import { CloseIcon, PlusIcon, SearchIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { CategoryLook } from '../_category/CategoryLook.tsx'
import { createCategoryInlineAction } from './actions.ts'
import styles from './categorypicker.module.scss'

type Category = QuickAddData['categories'][number]

/** What is open: the search, or its step for a new category. Null: only the field. */
export type Picking = 'search' | 'new' | null

type Props = {
  kind: 'expense' | 'income'
  /** Of this kind, most used and recent first. */
  categories: Category[]
  value: string | null
  onValueChange: (id: string) => void
  onCreated: (category: Category) => void
  picking: Picking
  onPickingChange: (picking: Picking) => void
  /** The entry's amount, in view while the search covers it on a phone. */
  amount: ReactNode
  /** Needs a connection, so not on the offline page. */
  canCreate: boolean
}

const RECENT = 6

/**
 * The entry's category (MON-102): a field that opens a search, with the most used and recent ones
 * first. On a phone the search is a sheet over the form, on a computer it opens under the field.
 */
export function CategoryPicker({
  kind,
  categories,
  value,
  onValueChange,
  onCreated,
  picking,
  onPickingChange,
  amount,
  canCreate,
}: Props) {
  const { t } = useWords()
  const labelId = useId()
  const wide = useWide()

  const field = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const chosen = useRef(false)
  const scrolled = useRef(0)

  const selected = categories.find((c) => c.id === value)
  const main = categories.find((c) => c.id === selected?.parentId)

  const scroller = () => field.current?.closest('.sf-dialog__body')
  function open() {
    chosen.current = false
    scrolled.current = scroller()?.scrollTop ?? 0
    setOpening((n) => n + 1)
    onPickingChange('search')
  }

  /**
   * Back to the form. After a choice the focus is on the field as a whole, where Enter saves the
   * entry and digits go to the amount; otherwise on the button that opened the search.
   */
  const target = () => (chosen.current ? field.current : button.current)
  /** From a phone's sheet, with the form where it was: Safari scrolls to what gets the focus. */
  function afterSheet() {
    const form = scroller()
    const top = scrolled.current
    requestAnimationFrame(() => form?.scrollTo({ top }))
    return target()
  }
  function close() {
    flushSync(() => onPickingChange(null))
    // On a phone the sheet gives the focus back once it has closed.
    if (wide) target()?.focus()
  }

  // A click elsewhere in the form closes the list, after it has done its own work: the list takes
  // room, so closing it any sooner would move what is being clicked.
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })
  useEffect(() => {
    if (!wide || picking !== 'search') return
    const onClick = (event: MouseEvent) => {
      if (!field.current || event.composedPath().includes(field.current)) return
      onPickingChange(null)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [wide, picking, onPickingChange])

  // The sheet keeps what it shows while it slides away.
  const [step, setStep] = useState<'search' | 'new'>('search')
  if (picking && picking !== step) setStep(picking)
  // Each opening starts afresh, also one before the last sheet is gone.
  const [opening, setOpening] = useState(0)

  const content = (
    <Content
      key={opening}
      kind={kind}
      categories={categories}
      value={value}
      picking={picking ?? step}
      onPickingChange={onPickingChange}
      onChoose={(id) => {
        chosen.current = true
        onValueChange(id)
        close()
      }}
      onCreated={(category) => {
        chosen.current = true
        onCreated(category)
        // The answer comes later, when the `close` it was sent with may be out of date.
        closeRef.current()
      }}
      onClose={wide ? close : undefined}
      canCreate={canCreate}
    />
  )

  return (
    <div
      ref={field}
      role="group"
      aria-labelledby={labelId}
      tabIndex={-1}
      className={styles.field}
      onKeyDown={(event) => {
        // Back to the form at once: not out of the form too, and not only clearing the search.
        if (!picking || event.key !== 'Escape') return
        // An open list of main categories closes alone. The key comes from the option in it.
        const list = (event.target as HTMLElement).closest('select')
        if (list && CSS.supports('selector(:open)') && list.matches(':open')) {
          event.stopPropagation()
          return
        }
        event.preventDefault()
        event.stopPropagation()
        close()
      }}
    >
      <span id={labelId} className={styles.label}>
        {t.quickAdd.category}
      </span>
      {wide && picking ? (
        content
      ) : (
        <button
          ref={button}
          type="button"
          className={styles.choose}
          onClick={open}
        >
          {selected ? (
            <>
              <SpotIcon name={selected.icon} tint={selected.color} />
              <span className={styles.chosen}>
                {selected.name}
                {main && (
                  <span className={styles.main}>
                    {' '}
                    {t.quickAdd.inMain(main.name)}
                  </span>
                )}
              </span>{' '}
              <span className={styles.change}>{t.quickAdd.change}</span>
            </>
          ) : (
            <>
              <SearchIcon />
              <span className={styles.placeholder}>
                {t.quickAdd.searchCategories}
              </span>
            </>
          )}
        </button>
      )}
      {!wide && (
        <Sheet
          open={picking !== null}
          onClose={() => onPickingChange(null)}
          title={step === 'new' ? t.quickAdd.newCategory : t.quickAdd.category}
          aside={amount}
          back={{
            label:
              step === 'new' ? t.quickAdd.backToSearch : t.quickAdd.backToEntry,
            onClick: () => onPickingChange(picking === 'new' ? 'search' : null),
          }}
          full
          returnFocus={afterSheet}
        >
          {content}
        </Sheet>
      )}
    </div>
  )
}

function Content({
  kind,
  categories,
  value,
  picking,
  onPickingChange,
  onChoose,
  onCreated,
  onClose,
  canCreate,
}: Pick<
  Props,
  | 'kind'
  | 'categories'
  | 'value'
  | 'onCreated'
  | 'onPickingChange'
  | 'canCreate'
> & {
  picking: 'search' | 'new'
  onChoose: (id: string) => void
  /** On a computer, where no sheet around it has a way back. */
  onClose?: () => void
}) {
  const { t } = useWords()

  const [query, setQuery] = useState('')
  const [all, setAll] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)

  // Under the field it may open out of view, below the form's foot.
  const inForm = onClose !== undefined
  useEffect(() => {
    if (inForm) box.current?.scrollIntoView({ block: 'nearest' })
  }, [inForm, all, picking])

  if (picking === 'new')
    return (
      <NewCategory
        ref={box}
        kind={kind}
        mains={categories.filter((c) => !c.parentId)}
        initialName={query.trim()}
        onCreated={onCreated}
        onClose={onClose}
      />
    )

  const searching = query.trim() !== ''
  const found = searching ? findCategories(categories, query) : []
  const chip = (category: Category, name: ReactNode) => (
    <ActionChip
      key={category.id}
      icon={<SpotIcon name={category.icon} tint={category.color} />}
      aria-pressed={category.id === value}
      onClick={() => onChoose(category.id)}
    >
      {name}
    </ActionChip>
  )
  const named = (label: string, items: Category[]) => {
    const names = shortNames(categories, items)
    return (
      <Chips key={label} label={label}>
        {items.map((c) => chip(c, names.get(c.id)))}
      </Chips>
    )
  }
  const { groups, single } = groupCategories(all ? categories : [])

  return (
    <div ref={box} className={onClose ? styles.inline : styles.covering}>
      <div
        className={styles.search}
        onKeyDown={(event) => {
          if (
            event.key !== 'Enter' ||
            // It confirms a word that is still being composed.
            event.nativeEvent.isComposing ||
            !(event.target instanceof HTMLInputElement)
          )
            return
          event.preventDefault()
          if (found[0]) onChoose(found[0].id)
        }}
      >
        <SearchField
          autoFocus
          label={t.quickAdd.searchCategories}
          placeholder={t.quickAdd.searchCategories}
          value={query}
          onValueChange={setQuery}
          maxLength={SEARCH_MAX_LENGTH}
        />
        {onClose && !query && (
          <IconButton
            className={styles.close}
            label={t.quickAdd.closeSearch}
            onClick={onClose}
          >
            <CloseIcon />
          </IconButton>
        )}
      </div>
      <div ref={list} tabIndex={-1} className={styles.list}>
        <p className="sr-only" aria-live="polite">
          {searching && t.quickAdd.found(found.length)}
        </p>
        {categories.length === 0 && <Note>{t.quickAdd.noCategories}</Note>}
        {searching ? (
          <Chips label={t.quickAdd.found(found.length)}>
            {found.length > 0 &&
              found.map((c) => {
                const main = categories.find((one) => one.id === c.parentId)
                return chip(
                  c,
                  main ? (
                    <>
                      {c.name}{' '}
                      <span className={styles.main}>
                        {t.quickAdd.inMain(main.name)}
                      </span>
                    </>
                  ) : (
                    c.name
                  ),
                )
              })}
          </Chips>
        ) : all ? (
          <>
            {groups.map(({ main, items }) => named(main.name, items))}
            {single.length > 0 &&
              named(
                groups.length > 0
                  ? t.quickAdd.singleCategories
                  : t.quickAdd.allCategories,
                single,
              )}
          </>
        ) : (
          categories.length > 0 &&
          named(t.quickAdd.recent, categories.slice(0, RECENT))
        )}
        <div className={styles.chips}>
          {(searching || !all) && categories.length > RECENT && (
            <Button
              variant="ghost"
              className={styles.all}
              onClick={() => {
                // Out of the field, so a phone's keyboard makes room for the list.
                list.current?.focus()
                setQuery('')
                setAll(true)
              }}
            >
              {t.quickAdd.allCategories}
            </Button>
          )}
          {canCreate && !(searching && hasCategory(categories, query)) && (
            <Button
              variant="ghost"
              className={styles.new}
              onClick={() => onPickingChange('new')}
            >
              <PlusIcon />
              <span className={styles.newName}>
                {searching
                  ? t.quickAdd.newNamed(query.trim())
                  : t.quickAdd.newCategory}
              </span>
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

/** Chips under their name. */
function Chips({ label, children }: { label: string; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className={styles.name}>
        {label}
      </p>
      {children && <div className={styles.chips}>{children}</div>}
    </div>
  )
}

/** A category added without leaving the entry (AC-4). */
function NewCategory({
  ref,
  kind,
  mains,
  initialName,
  onCreated,
  onClose,
}: {
  ref: Ref<HTMLDivElement>
  kind: 'expense' | 'income'
  mains: Category[]
  initialName: string
  onCreated: (category: Category) => void
  onClose?: () => void
}) {
  const { t } = useWords()

  const [name, setName] = useState(initialName)
  const [parentId, setParentId] = useState('')
  // null: its main category's icon, or the default of the entry's kind.
  const [icon, setIcon] = useState<IconName | null>(null)
  // null: its main category's colour, or its icon's.
  const [color, setColor] = useState<ColorName | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  // Added: Enter does not add it again while the sheet slides away.
  const added = useRef(false)
  const main = mains.find((c) => c.id === parentId)
  const shownIcon = icon ?? main?.icon ?? DEFAULT_CATEGORY_ICON[kind]

  function add() {
    if (!name.trim() || pending || added.current) return
    setError(null)
    startTransition(async () => {
      try {
        const result = await createCategoryInlineAction(
          kind,
          name.trim(),
          shownIcon,
          color,
          main?.id ?? null,
        )
        if (result.status === 'error') return setError(result.message)
        added.current = true
        onCreated(result.category)
      } catch (error) {
        unstable_rethrow(error)
        setError(t.outbox.needsConnection)
      }
    })
  }

  // Enter adds it wherever the focus is: Safari moves none to a clicked icon.
  const addRef = useRef(add)
  useEffect(() => {
    addRef.current = add
  })
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Enter' || event.isComposing) return
      const target = event.target as HTMLElement
      // In the list of main categories it chooses one.
      if (target.matches('button') || target.closest('select')) return
      event.preventDefault()
      // In the search for an icon it does nothing.
      if (!target.matches('[type="search"]')) addRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div ref={ref} className={onClose ? styles.inline : styles.covering}>
      {onClose && (
        <div className={styles.head}>
          <b>{t.quickAdd.newCategory}</b>
          <IconButton label={t.quickAdd.closeNew} onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </div>
      )}
      <TextField
        label={t.quickAdd.newCategoryName}
        value={name}
        onValueChange={setName}
        maxLength={80}
        autoComplete="off"
        autoFocus
      />
      {mains.length > 0 && (
        <Select
          label={t.categories.parent}
          value={parentId}
          onValueChange={setParentId}
          options={[
            { value: '', label: t.categories.noParent },
            ...mains.map((c) => ({ value: c.id, label: c.name })),
          ]}
        />
      )}
      <CategoryLook
        icon={shownIcon}
        color={color}
        main={main}
        onIconChange={setIcon}
        onColorChange={setColor}
      />
      {error && <Banner tone="problem">{error}</Banner>}
      <div className={styles.add}>
        <Button
          variant={onClose ? 'ghost' : 'primary'}
          block
          onClick={add}
          busy={pending}
        >
          {t.quickAdd.addCategory}
        </Button>
      </div>
    </div>
  )
}
