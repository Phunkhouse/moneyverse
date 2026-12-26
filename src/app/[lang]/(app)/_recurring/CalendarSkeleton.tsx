import {
  Card,
  SkeletonBox,
  SkeletonButton,
  SkeletonLine,
  SkeletonRows,
} from '@/ui/kit/index.ts'
import styles from './recurring.module.scss'

const WEEK = 7
/** As most months have. */
const WEEKS = 5

/** Calendar still loading: the month, the day, the totals and the payments. Put it inside a Skeleton. */
export function CalendarSkeleton() {
  return (
    <div className={styles.page} aria-hidden="true">
      <div>
        <div className={styles.month}>
          <SkeletonBox shape="round" width={32} height={32} />
          <SkeletonLine width={120} />
          <SkeletonBox shape="round" width={32} height={32} />
        </div>
        <div className={styles.grid}>
          {Array.from({ length: WEEK }, (_, day) => (
            <div key={day} className={`${styles.weekday} ${styles.dayShape}`}>
              <SkeletonLine width={18} />
            </div>
          ))}
          {Array.from({ length: WEEK * WEEKS }, (_, day) => (
            <div key={day} className={`${styles.day} ${styles.dayShape}`}>
              <SkeletonLine width={18} />
            </div>
          ))}
        </div>
        <div className={styles.legend}>
          <SkeletonLine width={72} />
          <SkeletonLine width={104} />
        </div>
      </div>
      <div className={styles.side}>
        <Card title={<SkeletonLine width={168} />}>
          <SkeletonLine width={160} />
        </Card>
        <Card title={<SkeletonLine width={120} />}>
          <dl className={styles.totals}>
            {[136, 96].map((width) => (
              <div key={width}>
                <dt>
                  <SkeletonLine width={width} />
                </dt>
                <dd>
                  <SkeletonLine width={96} />
                </dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card
          title={<SkeletonLine width={136} />}
          action={<SkeletonButton pill width={126} />}
        >
          <SkeletonRows count={5} lead meta={2} trail />
        </Card>
      </div>
    </div>
  )
}
