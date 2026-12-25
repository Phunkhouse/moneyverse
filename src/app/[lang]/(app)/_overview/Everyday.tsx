import Link from 'next/link'
import type { CSSProperties } from 'react'
import type { everydayOverview } from '@/app/_lib/money.ts'
import { TREND_DAYS } from '@/server/money/everyday.ts'
import { DayLine } from '@/ui/charts/DayLine.tsx'
import { dayPoints } from '@/ui/charts/smooth.ts'
import { AccountMark, Figure, Money } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import { BalanceLine } from '../_days/BalanceLine.tsx'
import styles from './everyday.module.scss'

type Balance = NonNullable<Awaited<ReturnType<typeof everydayOverview>>>

/** The most characters of an amount that fit when three tiles share a phone's row. */
const SHORT = 7

/**
 * Roughly how wide a figure is, in its own font size and never too little: it is drawn as large as
 * its box allows, up to a limit (`fit` in the styles).
 */
const ems = (figure: string) => {
  const digits = figure.replace(/\D/g, '').length
  return digits * 0.62 + (figure.length - digits) * 0.35
}

/** Přehled's key figure (ADR 0020): the everyday balance, and a tile for each account in it. */
export function Everyday({ balance }: { balance: Balance }) {
  const { t, formatMoney } = useWords()

  const { items, currency, total } = balance
  const figure = formatMoney(total, currency, { decimals: 'never' })
  const amounts = items.map((i) =>
    formatMoney(i.balance.minor, i.account.currency, { decimals: 'never' }),
  )
  const long = amounts.some(
    (amount) => amount.replace(/\s\D+$/u, '').length > SHORT,
  )
  /** Two rows of two rather than three and one. */
  const columns = items.length === 4 ? 2 : Math.min(items.length, 3)
  const phoneColumns = long ? Math.min(columns, 2) : columns
  return (
    <section
      className={styles.everyday}
      aria-label={t.overview.everyday}
      style={
        {
          '--columns': columns,
          '--phone-columns': phoneColumns,
        } as CSSProperties
      }
    >
      <Link href="/accounts" className={styles.total}>
        <div className={styles.totalText}>
          <h2 className={styles.label}>{t.overview.everyday}</h2>
          <span
            className={styles.figure}
            data-debt={total < 0 || undefined}
            style={{ '--ems': ems(figure) } as CSSProperties}
            title={balance.estimated ? t.money.estimated : undefined}
          >
            <Figure text={figure} />
          </span>
          <span className={styles.formula} aria-hidden="true">
            {items.map(({ account }, i) => (
              <span key={account.id}>
                {account.type === 'credit_card' ? '− ' : i > 0 && '+ '}
                {account.name}{' '}
              </span>
            ))}
          </span>
        </div>
        <div className={styles.totalTrend}>
          <BalanceLine
            days={balance.days}
            count={TREND_DAYS}
            currency={currency}
          />
        </div>
      </Link>
      <ul className={styles.tiles} data-pairs={phoneColumns === 2 || undefined}>
        {items.map(({ account, balance: own, converted, days }, i) => (
          <li key={account.id}>
            <Link
              href={`/accounts/${account.id}`}
              className={styles.tile}
              style={{ '--tint': `var(--${account.color})` } as CSSProperties}
            >
              <span className={styles.head}>
                <AccountMark account={account} />
                <span className={styles.name}>{account.name}</span>
              </span>
              <span
                className={styles.amount}
                data-debt={own.minor < 0 || undefined}
                style={{ '--ems': ems(amounts[i]) } as CSSProperties}
              >
                <Figure
                  text={amounts[i]}
                  unitClassName={
                    account.currency === currency ? styles.known : undefined
                  }
                />
              </span>
              <span className={styles.meta}>
                {converted ? (
                  <>
                    ≈ <Money {...converted} decimals="never" />
                  </>
                ) : (
                  <span className={styles.type}>
                    {t.accounts.types[account.type]} · {account.currency}
                  </span>
                )}
              </span>
              <span className={styles.trend}>
                <DayLine
                  points={dayPoints(
                    days.map((d) => d.minor),
                    TREND_DAYS,
                  )}
                  tint={account.color}
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
