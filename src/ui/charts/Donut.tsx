import type { Tint } from '../kit/Card.tsx'
import styles from './Small.module.scss'

const R = 58
const LENGTH = 2 * Math.PI * R
const GAP = 3

/** Shares of a whole as a ring. Decorative: put the same shares beside it as text. */
export function Donut({
  parts,
  label,
  value,
}: {
  /** Shares from 0 to 1, clockwise from the top. */
  parts: { tint: Tint; share: number }[]
  /** What the whole is, and its short amount, in the middle. */
  label: string
  value: string
}) {
  const shown = parts.filter((p) => p.share > 0)
  const gap = shown.length > 1 ? GAP : 0
  return (
    <svg
      className={styles.donut}
      width="140"
      height="140"
      viewBox="0 0 140 140"
      aria-hidden="true"
    >
      {shown.map((part, index) => {
        const before = shown.slice(0, index).reduce((s, p) => s + p.share, 0)
        // A tiny share still shows as a sliver.
        const length = Math.max(part.share * LENGTH - gap, 2)
        return (
          <circle
            key={part.tint}
            cx="70"
            cy="70"
            r={R}
            stroke={`var(--${part.tint})`}
            strokeDasharray={`${length} ${LENGTH - length}`}
            strokeDashoffset={-before * LENGTH}
            transform="rotate(-90 70 70)"
          />
        )
      })}
      <text className={styles.donutLabel} x="70" y="65">
        {label}
      </text>
      <text className={styles.donutValue} x="70" y="83">
        {value}
      </text>
    </svg>
  )
}
