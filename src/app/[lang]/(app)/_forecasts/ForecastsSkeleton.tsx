import {
  Card,
  SkeletonBox,
  SkeletonLine,
  SkeletonRows,
} from '@/ui/kit/index.ts'
import styles from './forecasts.module.scss'

/** Forecasts still loading: the main one, its two cards and a few others. Put it inside a Skeleton. */
export function ForecastsSkeleton() {
  return (
    <div className={styles.page} aria-hidden="true">
      <Card hero>
        <div className={styles.head}>
          <SkeletonBox shape="round" width={38} height={38} />
          <div>
            <SkeletonLine width={150} />
            <SkeletonLine width={210} />
          </div>
        </div>
        <div className={styles.verdict}>
          <SkeletonLine width={90} />
          <SkeletonBox shape="field" width={220} height={48} />
          <SkeletonLine width="80%" />
        </div>
        <SkeletonBox shape="chart" height={260} />
      </Card>
      <div className={styles.pair}>
        <Card title={<SkeletonLine width={90} />}>
          <SkeletonBox shape="tile" height={110} />
        </Card>
        <Card title={<SkeletonLine width={110} />}>
          <SkeletonRows count={3} meta={1} trail />
        </Card>
      </div>
    </div>
  )
}
