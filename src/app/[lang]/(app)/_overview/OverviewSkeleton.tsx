import { SkeletonBox, SkeletonLine, SkeletonRows } from '@/ui/kit/index.ts'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import styles from './overview.module.scss'

/** Přehled still loading: the figure, its chart and the accounts (the states board). */
export function OverviewSkeleton() {
  return (
    <ScreenSkeleton>
      <div className={styles.worth}>
        <div className={styles.eyebrow}>
          <SkeletonLine width={88} />
        </div>
        <SkeletonLine className={styles.worthFigure} width={240} />
        <div className={styles.delta}>
          <SkeletonLine width={176} />
        </div>
        <SkeletonBox height={214} className={styles.skeletonChart} />
      </div>
      <SkeletonRows count={4} lead meta trail />
    </ScreenSkeleton>
  )
}
