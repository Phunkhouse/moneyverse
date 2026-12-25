import type { Tint } from '../kit/Card.tsx'
import { smooth, type Curve, type Point } from './smooth.ts'
import styles from './DayLine.module.scss'

const at = ({ x, y }: Point) =>
  `${(x * 1000).toFixed(1)} ${(y * 100).toFixed(1)}`
const through = (curves: Curve[]) =>
  `M${at(curves[0].from)}${curves.map(({ c1, c2, to }) => `C${at(c1)} ${at(c2)} ${at(to)}`).join('')}`

/** A smooth line through days, as `dayPoints` places them. Decorative: exact values are beside it. */
export function DayLine({
  points,
  tint,
  today = false,
}: {
  points: Point[]
  /** `on-balance-trend` is for the everyday balance's own ground. */
  tint: Tint | 'on-balance-trend'
  /** Marks the way from yesterday, in the colour of the text around it. */
  today?: boolean
}) {
  const curves = smooth(points)
  if (curves.length === 0) return null
  const color = `var(--${tint})`
  const line = through(curves)
  return (
    <svg
      className={styles.line}
      viewBox="0 0 1000 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d={`${line}L1000 100L${(points[0].x * 1000).toFixed(1)} 100Z`}
        fill={color}
        opacity="0.22"
      />
      <path className={styles.stroke} d={line} stroke={color} />
      {today && (
        <path
          className={`${styles.stroke} ${styles.today}`}
          d={through(curves.slice(-1))}
        />
      )}
    </svg>
  )
}
