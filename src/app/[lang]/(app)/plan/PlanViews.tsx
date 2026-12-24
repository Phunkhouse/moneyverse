'use client'

import { useSearchParams } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { Segmented } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './plan.module.scss'

type PlanView = 'budgets' | 'calendar'

/**
 * Budgets or the calendar. The address decides, also when a link leads to a Plan visited before:
 * Next keeps that page's state, so the view follows each change of the address.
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
  const [view, setView] = useState(named)
  const [followed, setFollowed] = useState(named)
  if (named !== followed) {
    setFollowed(named)
    setView(named)
  }
  return (
    <div className={styles.views}>
      <div className={styles.switch}>
        <Segmented
          label={t.plan.view}
          value={view}
          onChange={(next) => {
            setView(next)
            window.history.replaceState(
              null,
              '',
              next === 'calendar' ? '/plan?view=calendar' : '/plan',
            )
          }}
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
