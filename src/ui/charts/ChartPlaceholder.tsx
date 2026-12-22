import { useWords } from '#words'
import styles from './Small.module.scss'

/** The first month has one value, which makes no line yet: dots stand where the others will be. */
export function ChartPlaceholder() {
  const { t } = useWords()

  return (
    <>
      <svg
        className={styles.placeholder}
        viewBox="0 0 306 60"
        aria-hidden="true"
      >
        <path d="M0 42H306" />
        {Array.from({ length: 11 }, (_, i) => (
          <circle key={i} cx={14 + i * 25.3} cy={36} r={3} />
        ))}
        <circle className={styles.placeholderSpot} cx={287} cy={31} r={16} />
        <circle className={styles.placeholderNow} cx={292} cy={36} r={4} />
      </svg>
      <p className={styles.placeholderText}>{t.overview.chartSoon}</p>
    </>
  )
}
