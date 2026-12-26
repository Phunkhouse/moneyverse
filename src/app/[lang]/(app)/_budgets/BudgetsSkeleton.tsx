import { DownhillSkeleton } from '@/ui/charts/DownhillSkeleton.tsx'
import {
  Card,
  SkeletonBox,
  SkeletonButton,
  SkeletonLine,
} from '@/ui/kit/index.ts'
import styles from './budgets.module.scss'

/** Budgets still loading: the whole budget's card, then a line per budget. Put it inside a Skeleton. */
export function BudgetsSkeleton() {
  return (
    <div className={styles.page} aria-hidden="true">
      <Card
        hero
        title={<SkeletonLine width={144} />}
        action={<SkeletonLine width={88} />}
      >
        <DownhillSkeleton />
      </Card>
      <Card
        title={<SkeletonLine width={80} />}
        action={<SkeletonButton pill width={114} />}
      >
        <ul className={styles.list}>
          {[96, 80, 112, 72, 64, 104].map((width, i) => (
            <li key={width}>
              <div className={styles.row}>
                <SkeletonBox shape="round" width={38} height={38} />
                <div className={styles.line}>
                  <div className={styles.top}>
                    <SkeletonLine width={width} />
                    <SkeletonLine width={120} />
                  </div>
                  <span className={styles.bar} />
                  {i % 2 === 1 && (
                    <span className={styles.covers}>
                      <SkeletonLine width="50%" />
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
