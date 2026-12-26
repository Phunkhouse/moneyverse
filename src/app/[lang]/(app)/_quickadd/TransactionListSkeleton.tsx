import { SkeletonBox, SkeletonLine } from '@/ui/kit/index.ts'
import styles from './transactions.module.scss'

/** TransactionList still loading, in its own layout: rows by day, or columns where there is room. */
export function TransactionListSkeleton({ days }: { days: number[] }) {
  return (
    <div className={styles.list} aria-hidden="true">
      <div className={styles.columns}>
        <div className={styles.row}>
          <SkeletonLine width={32} />
          <SkeletonLine width={40} />
          <SkeletonLine width={56} />
          <SkeletonLine width={48} />
          <div className={styles.amount}>
            <SkeletonLine width={48} />
          </div>
        </div>
      </div>
      {days.map((rows, index) => (
        <div key={index} className={styles.day}>
          <div className={styles.dayhead}>
            <SkeletonLine width={96} />
            <SkeletonLine width={64} />
          </div>
          {Array.from({ length: rows }, (_, row) => (
            <div key={row} className={`${styles.row} ${styles.entry}`}>
              <div className={styles.wide}>
                <SkeletonLine width={80} />
              </div>
              <div className={styles.name}>
                <SkeletonBox shape="round" width={38} height={38} />
                <div className={`${styles.text} ${styles.textShape}`}>
                  <div className={styles.title}>
                    <SkeletonLine width={row % 2 ? '45%' : '60%'} />
                  </div>
                  <div className={styles.meta}>
                    <div className={styles.narrow}>
                      <SkeletonLine width="75%" />
                    </div>
                  </div>
                </div>
              </div>
              <div className={styles.wide}>
                <SkeletonLine width="60%" />
              </div>
              <div className={styles.wide}>
                <SkeletonLine width="35%" />
              </div>
              <div className={styles.amount}>
                <SkeletonLine width={72} />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
