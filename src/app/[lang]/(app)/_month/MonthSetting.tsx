'use client'

import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  useTransition,
} from 'react'
import { addMonths, firstDayOf, monthOf } from '@/server/money/calendar.ts'
import {
  CALENDAR_MONTH,
  LAST_DAY,
  type Day,
  type MonthStart,
} from '@/server/money/types.ts'
import type { IsoDate } from '@/ui/format.ts'
import { ChoiceCards, Note, TextTiles } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { useSavedChoice } from '../_shell/useSavedChoice.ts'
import { setMonthStartAction } from './actions.ts'
import { MonthBand } from './MonthBand.tsx'
import { monthStartName } from './name.ts'
import styles from './month.module.scss'

/** The 1st is the calendar month, a choice of its own. */
const DAYS = [...Array.from({ length: 27 }, (_, i) => i + 2), LAST_DAY]

/** Arrow keys choose each day they pass: only the one they stop at is saved. */
const KEYS_REST = 700

/** The day the user's month starts on (R-31). Saved at once, with Undo. */
export function MonthSetting({
  monthStart,
  today,
}: {
  monthStart: MonthStart
  today: Day
}) {
  const { t, formatDayMonth } = useWords()
  const { notify } = useQuickAdd()
  const name = useId()
  /** What is chosen but not on the server yet. */
  const [chosen, setChosen] = useState<MonthStart | null>(null)
  const [, startTransition] = useTransition()
  const saveInOrder = useSavedChoice(monthStart, setMonthStartAction)
  const byKey = useRef(false)
  const waiting = useRef<{ timer: number; start: MonthStart } | null>(null)
  const shown = chosen ?? monthStart

  function save(start: MonthStart) {
    startTransition(async () => {
      const failed = { status: 'error', message: t.forms.failed } as const
      const { result, before, changed } = await saveInOrder(start).catch(
        () => ({ result: failed, before: start, changed: false }),
      )
      // Unless another day was chosen meanwhile.
      startTransition(() => setChosen((now) => (now === start ? null : now)))
      if (result.status === 'error')
        return notify({ message: result.message, problem: true })
      if (!changed) return
      notify({
        message: t.month.saved(monthStartName(t, start)),
        undo: async () => {
          const { result: undone } = await saveInOrder(before)
          return undone.status === 'ok'
            ? { message: t.quickAdd.undone }
            : { message: undone.message, problem: true }
        },
      })
    })
  }

  function saveWaiting() {
    if (!waiting.current) return
    const { timer, start } = waiting.current
    window.clearTimeout(timer)
    waiting.current = null
    save(start)
  }
  // Leaving the screen does not lose the day.
  const onLeave = useEffectEvent(saveWaiting)
  useEffect(() => () => onLeave(), [])

  function choose(value: string) {
    const start = Number(value) as MonthStart
    setChosen(start)
    if (waiting.current) window.clearTimeout(waiting.current.timer)
    waiting.current = {
      start,
      timer: window.setTimeout(saveWaiting, byKey.current ? KEYS_REST : 0),
    }
  }

  const next = firstDayOf(addMonths(monthOf(today, shown), 1), shown)
  return (
    <div
      className={styles.setting}
      onKeyDownCapture={() => (byKey.current = true)}
      onPointerDownCapture={() => (byKey.current = false)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) saveWaiting()
      }}
    >
      <MonthBand monthStart={shown} today={today} />
      <ChoiceCards
        name={name}
        label={t.month.title}
        value={shown === CALENDAR_MONTH ? String(CALENDAR_MONTH) : ''}
        onValueChange={choose}
        options={[
          {
            value: String(CALENDAR_MONTH),
            label: t.month.calendar,
            hint: t.month.calendarHint,
          },
        ]}
      />
      <TextTiles
        name={name}
        label={t.month.orStartsOn}
        value={shown === CALENDAR_MONTH ? '' : String(shown)}
        onValueChange={choose}
        options={DAYS.map((day) => ({
          value: String(day),
          label: day === LAST_DAY ? t.month.lastDay : t.month.day(day),
        }))}
      />
      <Note>
        {t.month.weekend} {t.month.valuesFrom(formatDayMonth(next as IsoDate))}
      </Note>
    </div>
  )
}
