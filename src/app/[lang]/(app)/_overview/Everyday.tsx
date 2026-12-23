import Link from 'next/link'
import type { CSSProperties } from 'react'
import type { everydayOverview } from '@/app/_lib/money.ts'
import { Sparkline } from '@/ui/charts/Sparkline.tsx'
import { AccountMark, Money } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './everyday.module.scss'

type Balance = NonNullable<Awaited<ReturnType<typeof everydayOverview>>>

/** The most characters of an amount that fit when three tiles share a phone's row. */
const SHORT = 9

/** Přehled's key figure (ADR 0020): the everyday balance, and a tile for each account in it. */
export function Everyday({ balance }: { balance: Balance }) {
  const { t, formatMoney, moneyParts } = useWords()

  const { items, currency, total } = balance
  const figure = formatMoney(total, currency, { decimals: 'never' })
  const amounts = items.map((i) =>
    moneyParts(i.balance.minor, i.account.currency),
  )
  const long = amounts.some(({ amount }) => amount.length > SHORT)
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
            data-long={figure.length > 13 || undefined}
            data-debt={total < 0 || undefined}
            title={balance.estimated ? t.money.estimated : undefined}
          >
            {figure}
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
          <Sparkline values={balance.trend} tint="on-ink-trend" />
        </div>
      </Link>
      <ul className={styles.tiles} data-pairs={phoneColumns === 2 || undefined}>
        {items.map(({ account, balance: own, converted, months }, i) => (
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
              >
                {amounts[i].amount}
                {amounts[i].unit && (
                  <span
                    className={
                      account.currency === currency ? styles.known : undefined
                    }
                  >
                    {'\u00a0'}
                    {amounts[i].unit}
                  </span>
                )}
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
                <Sparkline
                  values={months.map((m) => m.minor)}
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
