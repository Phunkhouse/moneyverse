'use client'

import { useSearchParams } from 'next/navigation'
import { startTransition, useOptimistic, type ReactNode } from 'react'
import { Segmented } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './plan.module.scss'

const VIEWS = ['budgets', 'calendar', 'forecasts'] as const
type PlanView = (typeof VIEWS)[number]

/**
 * Budgets, the calendar or forecasts. Only the address says which, also when a link leads to a Plan
 * visited before: Next keeps that page's state, so a view kept there could differ from it (MON-143).
 */
export function PlanViews(views: Record<PlanView, ReactNode>) {
  const { t } = useWords()

  const asked = useSearchParams().get('view')
  const named = VIEWS.find((one) => one === asked) ?? 'budgets'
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
                next === 'budgets' ? '/plan' : `/plan?view=${next}`,
              )
            })
          }
          options={VIEWS.map((value) => ({ value, label: t.plan[value] }))}
        />
      </div>
      {views[view]}
    </div>
  )
}
