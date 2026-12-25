'use client'

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'
import {
  findCategories,
  groupCategories,
  shortNames,
} from '@/app/_lib/category-choices.ts'
import {
  bestMatch,
  findDescriptions,
  markMatches,
} from '@/app/_lib/entry-search.ts'
import type { QuickAddData } from '@/app/_lib/money.ts'
import { SEARCH_MAX_LENGTH } from '@/server/money/search.ts'
import { DEFAULT_CATEGORY_ICON } from '@/server/money/types.ts'
import type { PastDescription } from '@/server/money/usage.ts'
import type { IsoDate } from '@/ui/format.ts'
import {
  ActionChip,
  Button,
  IconButton,
  Note,
  SearchField,
  Sheet,
  SpotIcon,
  useWide,
} from '@/ui/kit/index.ts'
import { CloseIcon, SearchIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import styles from './categorypicker.module.scss'

type Category = QuickAddData['categories'][number]

type Props = {
  kind: 'expense' | 'income'
  /** Of this kind, most used and recent first. */
  categories: Category[]
  /** Of this kind, the last used first. */
  descriptions: PastDescription[]
  today: string
  value: string | null
  /** The past description the chosen category came with. */
  cameWith: string | null
  onCategory: (id: string) => void
  onDescription: (past: PastDescription) => void
  /** Whether the search is open. */
  picking: boolean
  onPickingChange: (picking: boolean) => void
  /** The entry's amount, in view while the search covers it on a phone. */
  amount: ReactNode
}

const RECENT_CATEGORIES = 6
/** Shown before anything is typed, so that the recent categories stay in view under them. */
const RECENT_DESCRIPTIONS = { phone: 4, computer: 3 }
const FOUND_DESCRIPTIONS = 5

/**
 * The entry's category (MON-102): a field that opens a search in past descriptions, which bring
 * their last category (MON-113), and in categories. On a phone the search is a sheet over the
 * form, on a computer it opens under the field.
 */
export function CategoryPicker({
  cameWith,
  onCategory,
  onDescription,
  picking,
  onPickingChange,
  amount,
  ...choices
}: Props) {
  const { categories, kind, value } = choices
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
    onPickingChange(true)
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
    flushSync(() => onPickingChange(false))
    // On a phone the sheet gives the focus back once it has closed.
    if (wide) target()?.focus()
  }

  // A click elsewhere in the form closes the list, after it has done its own work: the list takes
  // room, so closing it any sooner would move what is being clicked.
  useEffect(() => {
    if (!wide || !picking) return
    const onClick = (event: MouseEvent) => {
      if (!field.current || event.composedPath().includes(field.current)) return
      onPickingChange(false)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [wide, picking, onPickingChange])

  // Each opening starts afresh, also one before the last sheet is gone.
  const [opening, setOpening] = useState(0)

  function choose(change: () => void) {
    chosen.current = true
    change()
    close()
  }
  const content = (
    <Search
      key={opening}
      {...choices}
      onCategory={(id) => choose(() => onCategory(id))}
      onDescription={(past) => choose(() => onDescription(past))}
      onClose={wide ? close : undefined}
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
        event.preventDefault()
        event.stopPropagation()
        close()
      }}
    >
      <span id={labelId} className={styles.label}>
        {selected && !(wide && picking)
          ? t.quickAdd.category
          : t.quickAdd.whatOrCategory}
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
                <span>
                  {selected.name}
                  {main && (
                    <span className={styles.main}>
                      {' '}
                      {t.quickAdd.inMain(main.name)}
                    </span>
                  )}
                </span>{' '}
                {cameWith && (
                  <span className={styles.cameWith}>
                    {t.quickAdd.lastUsedWith(cameWith)}
                  </span>
                )}
              </span>{' '}
              <span className={styles.change}>{t.quickAdd.change}</span>
            </>
          ) : (
            <>
              <SearchIcon />
              <span className={styles.placeholder}>
                {t.quickAdd.searchHint[kind]}
              </span>
            </>
          )}
        </button>
      )}
      {!wide && (
        <Sheet
          open={picking}
          onClose={() => onPickingChange(false)}
          title={t.quickAdd.whatOrCategory}
          aside={amount}
          back={{
            label: t.quickAdd.backToEntry,
            onClick: () => onPickingChange(false),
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

/** The field and what it finds: past descriptions as rows, categories as chips. */
function Search({
  kind,
  categories,
  descriptions,
  today,
  value,
  onCategory,
  onDescription,
  onClose,
}: Pick<
  Props,
  | 'kind'
  | 'categories'
  | 'descriptions'
  | 'today'
  | 'value'
  | 'onCategory'
  | 'onDescription'
> & {
  /** On a computer, where no sheet around it has a way back. */
  onClose?: () => void
}) {
  const { t, formatDate, formatDayAxis } = useWords()

  const [query, setQuery] = useState('')
  const [all, setAll] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)

  // Under the field it may open out of view, below the form's foot.
  const inForm = onClose !== undefined
  useEffect(() => {
    if (inForm) box.current?.scrollIntoView({ block: 'nearest' })
  }, [inForm, all])

  const typed = query.trim()
  const pastShown = typed
    ? findDescriptions(descriptions, typed).slice(0, FOUND_DESCRIPTIONS)
    : all
      ? []
      : descriptions.slice(
          0,
          RECENT_DESCRIPTIONS[inForm ? 'computer' : 'phone'],
        )
  const found = typed ? findCategories(categories, typed) : []
  // What Enter takes, highlighted.
  const best = typed ? bestMatch(pastShown, found, typed) : null
  const mainOf = (category: Category) =>
    categories.find((one) => one.id === category.parentId)
  const { groups, single } = groupCategories(all ? categories : [])

  function onKeyDown(event: KeyboardEvent) {
    // They confirm or move in a word that is still being composed.
    if (event.nativeEvent.isComposing) return
    const inSearch = event.target instanceof HTMLInputElement
    if (event.key === 'Enter' && inSearch) {
      event.preventDefault()
      if (best === 'description') onDescription(pastShown[0])
      else if (best === 'category') onCategory(found[0].id)
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const results = [
      ...list.current!.querySelectorAll<HTMLElement>('[data-result]'),
    ]
    const at = results.indexOf(document.activeElement as HTMLElement)
    if (at < 0 && !inSearch) return
    event.preventDefault()
    if (event.key === 'ArrowUp') {
      if (at > 0) results[at - 1].focus()
      else if (at === 0) box.current!.querySelector('input')!.focus()
      return
    }
    // Enter already takes the highlighted one, so the first key down goes to the one after it.
    const from = at < 0 ? results.findIndex((e) => 'best' in e.dataset) : at
    results[Math.min(from + 1, results.length - 1)]?.focus()
  }

  const chip = (category: Category, name: ReactNode, highlighted = false) => (
    <ActionChip
      key={category.id}
      icon={<SpotIcon name={category.icon} tint={category.color} />}
      aria-pressed={category.id === value}
      className={highlighted ? styles.best : undefined}
      data-result=""
      data-best={highlighted ? '' : undefined}
      onClick={() => onCategory(category.id)}
    >
      {name}
    </ActionChip>
  )
  const named = (label: string, items: Category[]) => {
    const names = shortNames(categories, items)
    return (
      <Group key={label} label={label}>
        <div className={styles.chips}>
          {items.map((c) => chip(c, names.get(c.id)))}
        </div>
      </Group>
    )
  }

  return (
    <div
      ref={box}
      className={onClose ? styles.inline : styles.covering}
      onKeyDown={onKeyDown}
    >
      <div className={styles.search}>
        <SearchField
          autoFocus
          label={t.quickAdd.search}
          placeholder={t.quickAdd.searchHint[kind]}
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
          {typed &&
            (best
              ? t.quickAdd.found(
                  pastShown.length,
                  found.length,
                  best === 'description' ? pastShown[0].what : found[0].name,
                )
              : t.quickAdd.nothingFound(typed))}
        </p>
        {categories.length === 0 && <Note>{t.quickAdd.noCategories}</Note>}
        {pastShown.length > 0 && (
          <Group
            label={
              typed ? t.quickAdd.descriptions : t.quickAdd.recentDescriptions
            }
          >
            <div className={styles.rows}>
              {pastShown.map((past, index) => {
                const category = categories.find(
                  (c) => c.id === past.categoryId,
                )
                const highlighted = best === 'description' && index === 0
                const day = past.date as IsoDate
                return (
                  <button
                    key={past.what}
                    type="button"
                    className={[styles.row, highlighted && styles.best]
                      .filter(Boolean)
                      .join(' ')}
                    data-result=""
                    data-best={highlighted ? '' : undefined}
                    onClick={() => onDescription(past)}
                  >
                    <SpotIcon
                      name={category?.icon ?? DEFAULT_CATEGORY_ICON[kind]}
                      tint={category?.color}
                    />
                    <span className={styles.what}>
                      <Marked text={past.what} query={typed} />
                    </span>{' '}
                    <span className={styles.last}>
                      {category && <span>{category.name}</span>}{' '}
                      <span>
                        {past.date.slice(0, 4) === today.slice(0, 4)
                          ? formatDayAxis(day)
                          : formatDate(day)}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </Group>
        )}
        {typed ? (
          <>
            {found.length > 0 && (
              <Group label={t.quickAdd.categories}>
                <div className={styles.chips}>
                  {found.map((c, index) => {
                    const main = mainOf(c)
                    return chip(
                      c,
                      <>
                        <Marked text={c.name} query={typed} />
                        {main && (
                          <>
                            {' '}
                            <span className={styles.main}>
                              <Marked
                                text={t.quickAdd.inMain(main.name)}
                                query={typed}
                              />
                            </span>
                          </>
                        )}
                      </>,
                      best === 'category' && index === 0,
                    )
                  })}
                </div>
              </Group>
            )}
            {!best && (
              // The line above is read out instead.
              <p className={styles.nothing} aria-hidden="true">
                {t.quickAdd.nothingFound(typed)}
              </p>
            )}
          </>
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
          named(
            t.quickAdd.recentCategories,
            categories.slice(0, RECENT_CATEGORIES),
          )
        )}
        {(typed || !all) && categories.length > RECENT_CATEGORIES && (
          <div className={styles.chips}>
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
          </div>
        )}
      </div>
    </div>
  )
}

/** Results under their name. */
function Group({ label, children }: { label: string; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className={styles.name}>
        {label}
      </p>
      {children}
    </div>
  )
}

/** A text with the typed letters marked. */
function Marked({ text, query }: { text: string; query: string }) {
  if (!query) return text
  return markMatches(text, query).map((part, index) =>
    part.match ? <mark key={index}>{part.text}</mark> : part.text,
  )
}
