import styles from './Brand.module.scss'
import { LETTERS, SPOT } from './mark.ts'

/** The logo: "mv" in the text's colour over a terra spot (docs/design/README.md). */
export function Mark({ size = 48 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <circle {...SPOT} className={styles.spot} />
      <path d={LETTERS} fill="currentColor" />
    </svg>
  )
}

/** The mark and the lowercase wordmark, by default in the desktop boards' sizes. */
export function Brand({
  size = 48,
  fontSize = '20px',
}: {
  size?: number
  fontSize?: string
}) {
  return (
    <span className={styles.brand} style={{ fontSize }}>
      {/* The box has empty sides: pulled left, so the spot starts where the text below does. */}
      <span className={styles.mark} style={{ marginLeft: -size * 0.16 }}>
        <Mark size={size} />
      </span>
      moneyverse
    </span>
  )
}
