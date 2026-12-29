'use client'

import { useSearchParams } from 'next/navigation'
import {
  createContext,
  startTransition,
  use,
  useOptimistic,
  type ReactNode,
} from 'react'
import { Segmented } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './plan.module.scss'

const VIEWS = ['budgets', 'calendar', 'forecasts'] as const
type PlanView = (typeof VIEWS)[number]

const Choice = createContext<{
  view: PlanView
  choose: (next: PlanView) => void
} | null>(null)

/**
 * Budgets, the calendar or forecasts. Only the address says which, also when a link leads to a Plan
 * visited before: Next keeps that page's state, so a view kept there could differ from it (MON-143).
 */
export function PlanViews({
  switcher,
  ...views
}: Record<PlanView, ReactNode> & {
  /** A PlanSwitch, which may wait for the choices to be known. */
  switcher: ReactNode
}) {
  const asked = useSearchParams().get('view')
  const named = VIEWS.find((one) => one === asked) ?? 'budgets'
  // The choice shows at once, and gives way to the address as soon as that has changed.
  const [view, setView] = useOptimistic(named)
  const choose = (next: PlanView) =>
    startTransition(() => {
      setView(next)
      window.history.replaceState(
        null,
        '',
        next === 'budgets' ? '/plan' : `/plan?view=${next}`,
      )
    })
  return (
    <div className={styles.views}>
      <div className={styles.switch}>
        <Choice value={{ view, choose }}>{switcher}</Choice>
      </div>
      {views[view]}
    </div>
  )
}

/** The switch itself. Until forecasts can be created here (MON-126), only who has one sees them. */
export function PlanSwitch({ forecasts = false }: { forecasts?: boolean }) {
  const { t } = useWords()

  const { view, choose } = use(Choice)!
  return (
    <Segmented
      label={t.plan.view}
      value={view}
      onChange={choose}
      options={VIEWS.filter(
        (one) => one !== 'forecasts' || forecasts || view === one,
      ).map((value) => ({ value, label: t.plan[value] }))}
    />
  )
}
