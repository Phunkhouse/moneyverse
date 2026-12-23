import type { Currency } from '../format.ts'
import { useWords } from '#words'
import { Figure } from './Figure.tsx'
import styles from './Money.module.scss'

type Props = {
  minor: number
  currency: Currency
  /** Colour negative amounts red (debts) or signed amounts by direction. */
  tone?: 'plain' | 'debt' | 'signed'
  signed?: boolean
  /** Converted at the last known rate (AC-15): underlined, with an explanation on hover. */
  estimated?: boolean
  /** 'never' rounds to whole units, for a large figure. */
  decimals?: 'auto' | 'never'
  /** As a large figure, with quiet decimals and currency (Figure). */
  figure?: boolean
  className?: string
}

/** An amount in its currency, formatted for the page's language with tabular figures. */
export function Money({
  minor,
  currency,
  tone = 'plain',
  signed = false,
  estimated = false,
  decimals,
  figure = false,
  className,
}: Props) {
  const { t, formatMoney } = useWords()

  const text = formatMoney(minor, currency, { signed, decimals })
  const classes = [
    styles.money,
    tone !== 'plain' && minor < 0 && styles.negative,
    tone === 'signed' && minor > 0 && styles.positive,
    estimated && styles.estimated,
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <span className={classes} title={estimated ? t.money.estimated : undefined}>
      {figure ? <Figure text={text} /> : text}
    </span>
  )
}
