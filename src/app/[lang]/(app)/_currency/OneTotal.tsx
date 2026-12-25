'use client'

import type { Currency } from '@/server/money/types.ts'
import { Figure } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './currency.module.scss'

// Made-up accounts and what they come to in each currency, for the picture only.
const ACCOUNTS = [
  { minor: 64_812_00, currency: 'CZK' },
  { minor: 1_240_00, currency: 'EUR' },
  { minor: 310_00, currency: 'USD' },
] as const
const TOTAL: Record<Currency, number> = {
  CZK: 101_299_00,
  EUR: 4_186_00,
  USD: 4_847_00,
}

/** What the setting does: accounts in their own currencies join into one total. */
export function OneTotal({ currency }: { currency: Currency }) {
  const { t, formatMoney } = useWords()
  const whole = { decimals: 'never' } as const
  return (
    <div className={styles.picture} aria-hidden="true">
      <div className={styles.accounts}>
        {ACCOUNTS.map(({ minor, currency }) => (
          <span key={currency}>{formatMoney(minor, currency, whole)}</span>
        ))}
      </div>
      <svg viewBox="0 0 60 112" className={styles.arrows}>
        <path d="M4 18C34 18 26 56 54 56M4 56H54M4 94C34 94 26 56 54 56M47 50l7 6-7 6" />
      </svg>
      <div>
        <p>{t.settings.oneTotal}</p>
        <div className={styles.total}>
          <Figure text={formatMoney(TOTAL[currency], currency, whole)} />
        </div>
      </div>
    </div>
  )
}
