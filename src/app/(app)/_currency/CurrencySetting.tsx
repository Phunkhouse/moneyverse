'use client'

import { useOptimistic, useTransition } from 'react'
import { CURRENCIES, type Currency } from '@/server/money/types.ts'
import { Segmented } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { setDisplayCurrencyAction } from './actions.ts'

const { currency: label, currencies, currencySaved } = cs.settings

/** What totals, budgets and charts are shown in (R-23). Saved at once, with Undo. */
export function CurrencySetting({ currency }: { currency: Currency }) {
  const { notify } = useQuickAdd()
  const [shown, setShown] = useOptimistic(currency)
  const [, startTransition] = useTransition()

  function choose(next: Currency) {
    if (next === shown) return
    startTransition(async () => {
      setShown(next)
      const result = await setDisplayCurrencyAction(next)
      if (result.status === 'error') {
        notify({ message: result.message, problem: true })
        return
      }
      notify({
        message: currencySaved(currencies[next]),
        undo: async () => {
          const undone = await setDisplayCurrencyAction(currency)
          return undone.status === 'ok'
            ? { message: cs.quickAdd.undone }
            : { message: undone.message, problem: true }
        },
      })
    })
  }

  return (
    <Segmented<Currency>
      label={label}
      value={shown}
      onChange={choose}
      options={CURRENCIES.map((value) => ({ value, label: currencies[value] }))}
    />
  )
}
