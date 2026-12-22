import {
  Card,
  SkeletonBox,
  SkeletonButton,
  SkeletonLine,
  SkeletonRows,
} from '@/ui/kit/index.ts'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import styles from './insights.module.scss'

/** Grafy while its data loads: the range, then the cards as they will stand. */
export function InsightsSkeleton() {
  return (
    <ScreenSkeleton>
      <SkeletonButton width={248} />
      <div className={styles.grid}>
        <Card
          className={`${styles.plain} ${styles.span}`}
          title={<SkeletonLine width={96} />}
        >
          <div className={styles.worth}>
            <SkeletonLine className={styles.figure} width={176} />
            <SkeletonLine width={120} />
          </div>
          <SkeletonBox height={200} className={styles.skeletonChart} />
        </Card>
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
