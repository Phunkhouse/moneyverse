import { Skeleton, SkeletonBox, SkeletonLine } from '@/ui/kit/index.ts'
import styles from './month.module.scss'

/** MonthSetting still loading: the band, the calendar month and the other days. */
export function MonthSkeleton() {
  return (
    <Skeleton className={styles.setting}>
      <SkeletonBox className={styles.bandShape} />
      <SkeletonBox shape="field" height={76} className={styles.calendarShape} />
      <div>
        <SkeletonLine width={80} />
        <div className={styles.dayShapes}>
          {Array.from({ length: 27 }, (_, day) => (
            <SkeletonBox key={day} shape="field" width={44} />
          ))}
          <SkeletonBox shape="field" width={88} />
        </div>
      </div>
      <SkeletonLine width="90%" />
    </Skeleton>
  )
}
