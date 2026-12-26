import { SkeletonBox, SkeletonLine } from '@/ui/kit/index.ts'
import styles from './balance-line.module.scss'

/** BalanceLine still loading, in its own layout. */
export function BalanceLineSkeleton() {
  return (
    <div className={styles.days}>
      <div className={styles.plot}>
        <SkeletonBox shape="chart" className={styles.plotShape} />
      </div>
      <div className={styles.under}>
        <SkeletonLine width={48} />
        <SkeletonLine width={80} />
      </div>
    </div>
  )
}
