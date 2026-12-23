import type { CSSProperties } from 'react'
import { SkeletonBox, SkeletonRows } from '@/ui/kit/index.ts'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import styles from './everyday.module.scss'

/** Přehled still loading: the everyday balance, net worth and the accounts. */
export function OverviewSkeleton() {
  return (
    <ScreenSkeleton>
      <div className={styles.loading}>
        <div className={styles.everyday}>
          <SkeletonBox className={styles.totalShape} />
          <div
            className={styles.tiles}
            style={{ '--columns': 3, '--phone-columns': 3 } as CSSProperties}
          >
            <SkeletonBox className={styles.tileShape} />
            <SkeletonBox className={styles.tileShape} />
            <SkeletonBox className={styles.tileShape} />
          </div>
        </div>
        <SkeletonBox className={styles.stripShape} />
      </div>
      <SkeletonRows count={4} lead meta trail />
    </ScreenSkeleton>
  )
}
