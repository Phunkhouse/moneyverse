import type { CSSProperties } from 'react'
import { SkeletonBox, SkeletonLine } from '../kit/Skeleton.tsx'
import ends from './ChartEnds.module.scss'
import styles from './Downhill.module.scss'

/** Downhill still loading, in its own layout. */
export function DownhillSkeleton() {
  return (
    <div className={styles.downhill}>
      <div className={`${styles.body} ${styles.corner}`}>
        <div
          className={`${styles.figure} ${styles.figureShape}`}
          style={{ '--ems': 5 } as CSSProperties}
        >
          <div>
            <SkeletonLine width={190} />
          </div>
        </div>
        <div className={styles.plot}>
          <SkeletonBox shape="chart" height="100%" />
        </div>
      </div>
      <div className={ends.ends}>
        <SkeletonLine width={40} />
        <SkeletonLine width={40} />
      </div>
    </div>
  )
}
