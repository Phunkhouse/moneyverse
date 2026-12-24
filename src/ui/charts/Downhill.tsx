import type { CSSProperties } from 'react'
import { cornerIsFree, downhill } from './downhill.ts'
import { splitAmount } from '../format.ts'
import { FigureParts } from '../kit/Figure.tsx'
import styles from './Downhill.module.scss'

/** The figure's size on a wide card and that card's least width, as in the styles. */
const FIGURE = 48
const WIDE = 620
const PLOT = 230

/**
 * About how wide the figure is, in its own font sizes: digits, marks, the small parts, the word.
 * Fitted to Geist's digits and DM Sans, so measure again when either font changes.
 */
function emsOf(amount: string, word: string) {
  const { sign, before, whole, decimals, after } = splitAmount(amount)
  const digits = whole.replace(/\D/g, '').length
  const small = `${before}${decimals}${after}`.length
  return (
    (sign.length + digits) * 0.62 +
    (whole.length - digits) * 0.3 +
    small * 0.36 +
    (word.length + 1) * 0.24
  )
}

/**
 * The money left of a budget, running down to the month's end, against an even pace (board
 * "Budget card"). Drawn only: the sentence beside it says the same.
 */
export function Downhill({
  leftByDay,
  days,
  tone,
  amount,
  word,
  labels,
}: {
  /** The full budget, then what was left after each day up to today; below zero when over. */
  leftByDay: number[]
  days: number
  tone: 'even' | 'below' | 'over'
  /** The figure: what is left, or how much is over, with the word that says which. */
  amount: string
  word: string
  labels: { first: string; today: string; last: string }
}) {
  const drawn = downhill(leftByDay, days)
  const { line, zero, today } = drawn
  const at = ({ x, y }: { x: number; y: number }) =>
    `${(x * 1000).toFixed(1)},${(y * 1000).toFixed(1)}`
  const points = line.map(at).join(' ')
  const floor = (x: number) => at({ x, y: zero })
  const ems = emsOf(amount, word)
  const corner = cornerIsFree(drawn, {
    width: Math.min(1, (ems * FIGURE) / WIDE),
    height: (FIGURE * 1.1 + 10) / PLOT,
  })
  const left = `${(today.x * 100).toFixed(2)}%`
  const top = `${(today.y * 100).toFixed(2)}%`
  // A date gives way to "Today": on a narrow card sooner.
  const hides = (distance: number) =>
    distance < 0.105 ? styles.touches : distance < 0.19 ? styles.near : ''
  return (
    <div className={`${styles.downhill} ${styles[tone]}`} aria-hidden="true">
      <div className={`${styles.body} ${corner ? styles.corner : ''}`}>
        <p
          className={styles.figure}
          style={{ '--ems': ems.toFixed(2) } as CSSProperties}
        >
          <FigureParts text={amount} />
          <span> {word}</span>
        </p>
        <div className={styles.plot}>
          <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
            <polygon
              className={styles.spent}
              points={`${floor(0)} ${points} ${floor(today.x)}`}
            />
            {tone !== 'over' && today.x < 1 && (
              <>
                <polygon
                  className={styles.ahead}
                  points={`${floor(today.x)} ${at(today)} ${floor(1)}`}
                />
                <polyline
                  className={styles.dots}
                  points={`${at(today)} ${floor(1)}`}
                />
              </>
            )}
            <polyline
              className={styles.pace}
              points={`${at(line[0])} ${floor(1)}`}
            />
            <polyline
              className={styles.floor}
              points={`${floor(0)} ${floor(1)}`}
            />
            <polyline className={styles.line} points={points} />
          </svg>
          <i className={styles.now} style={{ left, top }} />
          <i className={styles.dot} style={{ left, top }} />
        </div>
      </div>
      <p className={styles.ends}>
        <span className={hides(today.x)}>{labels.first}</span>
        <b
          style={{
            left,
            translate: today.x < 0.05 ? '0' : today.x > 0.95 ? '-100%' : '-50%',
          }}
        >
          {labels.today}
        </b>
        <span className={hides(1 - today.x)}>{labels.last}</span>
      </p>
    </div>
  )
}
