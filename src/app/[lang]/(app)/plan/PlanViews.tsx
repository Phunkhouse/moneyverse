'use client'

import { useSearchParams } from 'next/navigation'
import { startTransition, useOptimistic, type ReactNode } from 'react'
import { Segmented } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './plan.module.scss'

type PlanView = 'budgets' | 'calendar'

/**
 * Budgets or the calendar. Only the address says which, also when a link leads to a Plan visited
 * before: Next keeps that page's state, so a view kept there could differ from it (MON-143).
 */
export function PlanViews({
  budgets,
  calendar,
}: {
  budgets: ReactNode
  calendar: ReactNode
}) {
  const { t } = useWords()

  const named: PlanView =
    useSearchParams().get('view') === 'calendar' ? 'calendar' : 'budgets'
  // The choice shows at once, and gives way to the address as soon as that has changed.
  const [view, setView] = useOptimistic(named)
  return (
    <div className={styles.views}>
      <div className={styles.switch}>
        <Segmented
          label={t.plan.view}
          value={view}
          onChange={(next) =>
            startTransition(() => {
              setView(next)
              window.history.replaceState(
                null,
                '',
                next === 'calendar' ? '/plan?view=calendar' : '/plan',
              )
            })
          }
          options={[
            { value: 'budgets', label: t.plan.budgets },
            { value: 'calendar', label: t.plan.calendar },
          ]}
        />
      </div>
      {view === 'calendar' ? calendar : budgets}
    </div>
  )
}
