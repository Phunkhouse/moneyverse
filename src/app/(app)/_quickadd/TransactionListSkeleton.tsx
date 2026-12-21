import { SkeletonLine, SkeletonRows } from '@/ui/kit/index.ts'
import styles from './transactions.module.scss'

/** The grouped TransactionList still loading: days with a heading and rows. */
export function TransactionListSkeleton({ days }: { days: number[] }) {
  return (
    <div className={styles.list}>
      {days.map((rows, index) => (
        <div key={index} className={styles.day}>
          <div className={styles.dayhead}>
            <SkeletonLine width={64} />
            <SkeletonLine width={56} />
          </div>
          <SkeletonRows count={rows} lead meta trail />
        </div>
      ))}
    </div>
  )
}
