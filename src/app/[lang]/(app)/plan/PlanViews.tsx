'use client'

import { useState, type ReactNode } from 'react'
import { Segmented } from '@/ui/kit/index.ts'
import { useWords } from '#words'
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
  const { t } = useWords()

  const [view, setView] = useState(initial)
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
              next === 'kalendar' ? '/plan?zobrazeni=kalendar' : '/plan',
            )
          }}
          options={[
            { value: 'rozpocty', label: t.plan.budgets },
            { value: 'kalendar', label: t.plan.calendar },
          ]}
        />
      </div>
      {view === 'kalendar' ? calendar : budgets}
    </div>
  )
}
