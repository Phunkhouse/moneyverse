import type { CSSProperties } from 'react'
import { SpendingBlocksSkeleton } from '@/ui/charts/SpendingBlocksSkeleton.tsx'
import {
  Card,
  SkeletonBox,
  SkeletonButton,
  SkeletonLine,
  SkeletonRows,
} from '@/ui/kit/index.ts'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import everyday from './everyday.module.scss'
import styles from './overview.module.scss'
import { PREVIEW_COUNT } from './preview.ts'

/** Přehled still loading: the everyday balance, net worth, the accounts, spending and what is coming up. */
export function OverviewSkeleton() {
  return (
    <ScreenSkeleton>
      <div className={styles.grid}>
        <div className={`${styles.all} ${styles.top}`}>
          <div className={everyday.everyday}>
            <SkeletonBox className={everyday.totalShape} />
            <div
              className={everyday.tiles}
              style={{ '--columns': 3, '--phone-columns': 3 } as CSSProperties}
            >
              {[0, 1, 2].map((tile) => (
                <SkeletonBox
                  key={tile}
                  shape="tile"
                  className={everyday.tileShape}
                />
              ))}
            </div>
          </div>
          <div className={everyday.strip}>
            <div>
              <SkeletonLine width={64} />
              <div className={everyday.worth}>
                <div className={everyday.stripFigure}>
                  <SkeletonLine width={150} />
                </div>
              </div>
            </div>
            <div className={everyday.stripTrend}>
              <SkeletonBox shape="chart" height={48} />
            </div>
          </div>
        </div>
        <div className={styles.accounts}>
          <Card
            className={styles.plain}
            title={<SkeletonLine width={80} />}
            action={<SkeletonButton pill width={123} />}
          >
            <SkeletonRows
              count={PREVIEW_COUNT}
              lead
              meta={1}
              trail
              tint="stone"
            />
          </Card>
        </div>
        <div className={`${styles.two} ${styles.spending}`}>
          <Card hero title={<LinkedTitle width={144} />}>
            <SpendingBlocksSkeleton />
          </Card>
        </div>
        <div className={styles.all}>
          <Card title={<LinkedTitle width={88} />}>
            <SkeletonRows count={3} lead meta={1} trail />
          </Card>
        </div>
      </div>
    </ScreenSkeleton>
  )
}

/** A title that will be a link, whose head is as high as one with a pill (Card). */
function LinkedTitle({ width }: { width: number }) {
  return (
    <span className={styles.linkedShape}>
      <SkeletonLine width={width} />
    </span>
  )
}
