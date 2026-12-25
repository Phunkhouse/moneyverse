import type { CSSProperties } from 'react'
import type { ColorName, Currency, IconName } from '@/server/money/types.ts'
import { useWords } from '#words'
import { splitAmount } from '../format.ts'
import { FigureParts, figureEms } from '../kit/Figure.tsx'
import { LineIcon } from '../kit/SpotIcon.tsx'
import { blockLayouts, topBlocks, type BlockLayout } from './blocks.ts'
import styles from './SpendingBlocks.module.scss'

export type SpendingBlock = {
  id: string
  name: string
  icon: IconName
  color: ColorName
  minor: number
  /** How much it is over its own budget; null within it. */
  over: number | null
}

/**
 * A block's amount at its smallest text, with the space around it. Like `figureEms`, this and
 * `wantOf` are fitted to the font: measure again when it changes, or text may be cut off.
 */
const needOf = (digits: string) => {
  const count = digits.replace(/\D/g, '').length
  return Math.ceil(count * 8.4 + (digits.length - count) * 4) + 24
}

/** The same for its name's longest word, up to one that fits beside two others on a phone. */
const wantOf = (name: string) =>
  Math.min(
    90,
    Math.max(...name.split(/\s+/).map((word) => word.length)) * 7.2 + 24,
  )

const percent = (share: number) => `${(share * 100).toFixed(3)}%`

const placeOf = (prefix: string, { places }: BlockLayout, i: number) => ({
  [`--${prefix}-x`]: percent(places[i].x),
  [`--${prefix}-y`]: percent(places[i].y),
  [`--${prefix}-width`]: percent(places[i].width),
  [`--${prefix}-height`]: percent(places[i].height),
})

/**
 * What was spent of the whole budget, and in which budgets: a block for each, as large as its
 * spending (board "Spending card"). A screen reader gets a sentence and a list.
 */
export function SpendingBlocks({
  spent,
  budget,
  over,
  blocks,
  currency,
  period,
}: {
  spent: number
  budget: number
  /** How much the whole is over its budget; null within it. */
  over: number | null
  blocks: SpendingBlock[]
  currency: Currency
  /** The days it covers, where the month is not a calendar one. */
  period?: string | null
}) {
  const { formatMoney, t } = useWords()

  const whole = (minor: number) =>
    formatMoney(minor, currency, { decimals: 'never' })
  /** Without the currency, which the total above has. */
  const plain = (minor: number) => {
    const { sign, whole: digits } = splitAmount(whole(minor))
    return sign + digits
  }
  const spoken = ({ name, minor, over }: SpendingBlock) =>
    t.budgets.block(
      name,
      formatMoney(minor, currency),
      over === null ? null : formatMoney(over, currency),
    )

  const { shown, rest } = topBlocks(blocks)
  const drawn: SpendingBlock[] =
    rest.length === 0
      ? shown
      : [
          ...shown,
          {
            id: 'others',
            name: t.budgets.others,
            icon: 'dots',
            color: 'stone',
            minor: rest.reduce((sum, b) => sum + b.minor, 0),
            over: null,
          },
        ]
  const amounts = drawn.map((b) => plain(b.minor))
  const { narrow, wide } = blockLayouts(
    drawn.map((b) => b.minor),
    amounts.map(needOf),
    drawn.map((b) => wantOf(b.name)),
  )
  const figure = whole(spent)
  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <p className="sr-only">
          {period && `${period}: `}
          {formatMoney(spent, currency)}{' '}
          {t.budgets.spentOf(formatMoney(budget, currency))}
          {over !== null &&
            ` ${t.budgets.overBy} ${formatMoney(over, currency)}.`}
        </p>
        <div className={styles.total} aria-hidden="true">
          <p
            className={styles.figure}
            data-over={over !== null || undefined}
            style={{ '--ems': figureEms(figure).toFixed(2) } as CSSProperties}
          >
            <FigureParts text={figure} />
          </p>
          <p className={styles.of}>{t.budgets.of(whole(budget))}</p>
        </div>
        {drawn.length === 0 ? (
          <p className={styles.nothing}>{t.budgets.nothingSpent}</p>
        ) : (
          <ul
            className={styles.blocks}
            style={
              {
                '--narrow': `${narrow.height}px`,
                '--wide': `${wide.height}px`,
              } as CSSProperties
            }
          >
            {drawn.map((block, i) => (
              <li
                key={block.id}
                style={
                  {
                    ...placeOf('narrow', narrow, i),
                    ...placeOf('wide', wide, i),
                    '--tint': `var(--${block.color})`,
                    '--ems': figureEms(amounts[i]).toFixed(2),
                  } as CSSProperties
                }
              >
                <span className="sr-only">
                  {block.id === 'others'
                    ? t.budgets.blockOf(spoken(block), rest.map(spoken))
                    : spoken(block)}
                </span>
                <div
                  className={styles.block}
                  // "Other" too, when a budget in it is over; its text says which.
                  data-over={
                    block.over !== null ||
                    (block.id === 'others' &&
                      rest.some((b) => b.over !== null)) ||
                    undefined
                  }
                  aria-hidden="true"
                >
                  <LineIcon name={block.icon} />
                  <div>
                    <p className={styles.name}>{block.name}</p>
                    <p className={styles.amount}>{amounts[i]}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
