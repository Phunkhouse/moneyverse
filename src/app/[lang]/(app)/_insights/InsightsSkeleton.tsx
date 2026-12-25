import {
  Card,
  SkeletonBox,
  SkeletonButton,
  SkeletonLine,
  SkeletonRows,
} from '@/ui/kit/index.ts'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import styles from './insights.module.scss'

/** Grafy while its data loads: net worth, the range, then the cards as they will stand. */
export function InsightsSkeleton() {
  return (
    <ScreenSkeleton>
      <Card className={styles.plain} title={<SkeletonLine width={96} />}>
        <div className={styles.netFigure}>
          <SkeletonLine width={176} />
        </div>
        <div className={styles.netChange}>
          <SkeletonLine width={200} />
        </div>
        <SkeletonBox height={248} className={styles.skeletonChart} />
      </Card>
      <SkeletonButton width={248} />
      <div className={styles.grid}>
        <Card className={styles.plain} title={<SkeletonLine width={136} />}>
          <SkeletonBox height={170} className={styles.skeletonChart} />
        </Card>
        <Card
          className={`${styles.plain} ${styles.tall}`}
          title={<SkeletonLine width={160} />}
        >
          <SkeletonRows count={5} lead meta trail />
        </Card>
        <Card className={styles.plain} title={<SkeletonLine width={112} />}>
          <SkeletonBox height={170} className={styles.skeletonChart} />
        </Card>
      </div>
    </ScreenSkeleton>
  )
}
