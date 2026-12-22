'use client'

import { useState, type ReactNode } from 'react'
import { Segmented } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import styles from './plan.module.scss'

export type PlanView = 'rozpocty' | 'kalendar'

/** Budgets or the calendar. The choice is in the address, so a link and a reload keep it. */
export function PlanViews({
  initial,
  budgets,
  calendar,
}: {
  initial: PlanView
  budgets: ReactNode
  calendar: ReactNode
}) {
  const [view, setView] = useState(initial)
  return (
    <div className={styles.views}>
      <div className={styles.switch}>
        <Segmented
          label={cs.plan.view}
          value={view}
          onChange={(next) => {
            setView(next)
            window.history.replaceState(
              null,
              '',
              next === 'kalendar' ? '/plan?zobrazeni=kalendar' : '/plan',
            )
          }}
          options={[
            { value: 'rozpocty', label: cs.plan.budgets },
            { value: 'kalendar', label: cs.plan.calendar },
          ]}
        />
      </div>
      {view === 'kalendar' ? calendar : budgets}
    </div>
  )
}
