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
      <Card
        className={styles.plain}
        title={<SkeletonLine width={96} />}
        action={<SkeletonBox shape="button" width={192} height={52} />}
      >
        <div className={styles.netFigure}>
          <SkeletonLine width={210} />
        </div>
        <div className={styles.netChange}>
          <SkeletonLine width="85%" className={styles.changeShape} />
        </div>
        <div className={styles.chart}>
          <SkeletonBox shape="chart" className={styles.worthShape} />
        </div>
        <div className={styles.periods}>
          <SkeletonBox shape="button" height={52} />
        </div>
        <div className={styles.noteShape}>
          <SkeletonLine width="95%" />
          <SkeletonLine width="70%" />
        </div>
      </Card>
      <SkeletonBox shape="button" width={240} height={52} />
      <div className={styles.grid}>
        <Card className={styles.plain} title={<SkeletonLine width={136} />}>
          <div className={`${styles.chips} ${styles.chipShapes}`}>
            {[124, 76, 64, 80].map((width) => (
              <SkeletonButton key={width} width={width} />
            ))}
          </div>
          <div className={styles.chart}>
            <SkeletonBox shape="chart" height={170} />
          </div>
          <div className={styles.noteShape}>
            <SkeletonLine width={184} />
          </div>
          <div className={styles.noteShape}>
            <SkeletonLine width={208} />
          </div>
        </Card>
        <Card
          className={`${styles.plain} ${styles.tall}`}
          title={<SkeletonLine width={176} />}
        >
          <SkeletonRows count={7} lead meta={1} trail />
        </Card>
        <Card className={styles.plain} title={<SkeletonLine width={144} />}>
          <div className={styles.period}>
            <SkeletonLine width={120} />
          </div>
          <div className={styles.tiles}>
            <SkeletonBox shape="tile" height={76} />
            <SkeletonBox shape="tile" height={76} />
          </div>
          <div className={styles.saved}>
            <SkeletonLine width={216} />
          </div>
          <div className={styles.chart}>
            <SkeletonBox shape="chart" height={170} />
          </div>
          <div className={styles.noteShape}>
            <SkeletonLine width={136} />
          </div>
        </Card>
      </div>
    </ScreenSkeleton>
  )
}
