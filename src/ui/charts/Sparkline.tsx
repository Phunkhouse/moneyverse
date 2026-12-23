import type { Tint } from '../kit/Card.tsx'
import styles from './Small.module.scss'

const WIDTH = 300
const HEIGHT = 44
const TOP = 6
const BOTTOM = 36

/** The shape of a trend, without a scale: decorative, so exact values belong elsewhere. */
export function Sparkline({
  values,
  tint,
}: {
  values: number[]
  /** `on-balance-trend` is for the everyday balance's own ground. */
  tint: Tint | 'on-balance-trend'
}) {
  if (values.length < 2) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const points = values
    .map((value, i) => {
      const x = (i / (values.length - 1)) * WIDTH
      const y =
        max === min
          ? (TOP + BOTTOM) / 2
          : BOTTOM - ((value - min) / (max - min)) * (BOTTOM - TOP)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const color = `var(--${tint})`
  return (
    <svg
      className={styles.sparkline}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon
        points={`0,${HEIGHT} ${points} ${WIDTH},${HEIGHT}`}
        fill={color}
        opacity="0.28"
      />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
