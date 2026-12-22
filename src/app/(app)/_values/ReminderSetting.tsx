'use client'

import { useOptimistic, useTransition } from 'react'
import type { MonthValuesData } from '@/app/_lib/money.ts'
import { VALUE_REMINDERS, type ValueReminder } from '@/server/money/types.ts'
import { formatMonthLong } from '@/ui/format.ts'
import { Card, ChoiceChips } from '@/ui/kit/index.ts'
import { ClockIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { setValueReminderAction } from './actions.ts'
import styles from './values.module.scss'

const { reminder: words } = cs.values

/** How often an investment asks for its value (R-9). Saved at once, with Undo. */
export function ReminderSetting({
  account,
}: {
  account: MonthValuesData['accounts'][number]
}) {
  const { notify } = useQuickAdd()
  const [shown, setShown] = useOptimistic(account.reminder)
  const [pending, startTransition] = useTransition()

  function choose(next: ValueReminder) {
    if (next === shown) return
    startTransition(async () => {
      setShown(next)
      const result = await setValueReminderAction(account.id, next)
      if (result.status === 'error') {
        notify({ message: result.message, problem: true })
        return
      }
      notify({
        message: words.saved(words.names[next]),
        undo: async () => {
          const undone = await setValueReminderAction(
            account.id,
            account.reminder,
          )
          return undone.status === 'ok'
            ? { message: cs.quickAdd.undone }
            : { message: undone.message, problem: true }
        },
      })
    })
  }

  return (
    <Card icon={<ClockIcon />} title={words.title}>
      <div className={styles.reminder}>
        <ChoiceChips<ValueReminder>
          label={words.title}
          hideLabel
          options={VALUE_REMINDERS.map((value) => ({
            value,
            label: words.names[value],
          }))}
          value={shown}
          onValueChange={choose}
        />
        {/* The next month comes from the server, so it waits for the save. */}
        <p className={styles.muted} aria-busy={pending}>
          {shown === 'never'
            ? words.neverHint
            : shown === 'monthly'
              ? words.monthlyHint
              : pending || account.due || !account.next
                ? words.countedHint
                : `${words.nextValue(formatMonthLong(account.next))} ${words.countedHint}`}
        </p>
      </div>
    </Card>
  )
}
