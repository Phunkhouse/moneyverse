'use client'

import { useOptimistic, useTransition } from 'react'
import { CURRENCIES, type Currency } from '@/server/money/types.ts'
import { PictureChoice } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import { setDisplayCurrencyAction } from './actions.ts'
import { OneTotal } from './OneTotal.tsx'
import styles from './currency.module.scss'

/** What totals, budgets and charts are shown in (R-23). Saved at once, with Undo. */
export function CurrencySetting({ currency }: { currency: Currency }) {
  const { t, currencySymbol } = useWords()
  const { currency: label, currencies, currencySaved } = t.settings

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
            ? { message: t.quickAdd.undone }
            : { message: undone.message, problem: true }
        },
      })
    })
  }

  return (
    <>
      <OneTotal currency={shown} />
      <div className={styles.choice}>
        <PictureChoice<Currency>
          label={label}
          value={shown}
          onValueChange={choose}
          options={CURRENCIES.map((value) => ({
            value,
            label: currencies[value],
            picture: (
              <span className={styles.coin}>{currencySymbol(value)}</span>
            ),
          }))}
        />
      </div>
    </>
  )
}
