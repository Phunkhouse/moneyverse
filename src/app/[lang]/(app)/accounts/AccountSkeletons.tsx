import {
  Card,
  SkeletonBox,
  SkeletonLine,
  SkeletonRows,
} from '@/ui/kit/index.ts'
import { BalanceLineSkeleton } from '../_days/BalanceLineSkeleton.tsx'
import { TransactionListSkeleton } from '../_quickadd/TransactionListSkeleton.tsx'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import account from './[id]/account.module.scss'
import styles from './accounts.module.scss'

/** The first groups most have, with their colours. */
const GROUPS = [
  { tint: 'ochre', rows: 3 },
  { tint: 'sage', rows: 2 },
  { tint: 'slate', rows: 2 },
] as const

/** Účty still loading: net worth with its ring, then groups. */
export function AccountsSkeleton() {
  return (
    <ScreenSkeleton>
      <div className={styles.columns}>
        <Card hero>
          <SkeletonLine className={styles.eyebrow} width={72} />
          <SkeletonLine className={styles.worth} width={220} />
          <div className={styles.sides}>
            <SkeletonLine width={136} />
            <SkeletonLine width={112} />
          </div>
          <div className={styles.composition}>
            <SkeletonBox shape="round" width={140} height={140} />
            <ul>
              {[72, 56, 80, 64].map((width) => (
                <li key={width}>
                  <SkeletonLine width={width} />
                  <b>
                    <SkeletonLine width={28} />
                  </b>
                </li>
              ))}
            </ul>
          </div>
        </Card>
        {GROUPS.map(({ tint, rows }) => (
          <Card key={tint} tint={tint} className={styles.group}>
            <div className={styles.groupHead}>
              <SkeletonLine width={80} />
              <SkeletonLine width={88} />
            </div>
            <SkeletonLine className={styles.groupTotal} width={152} />
            <div className={styles.trend}>
              <BalanceLineSkeleton />
            </div>
            <SkeletonRows count={rows} lead meta={1} trail trailSub raised />
          </Card>
        ))}
      </div>
    </ScreenSkeleton>
  )
}

/** One account's page still loading: the figure and its chart, then the list. */
export function AccountSkeleton() {
  return (
    <ScreenSkeleton>
      <div className={account.columns}>
        <div className={account.main}>
          <div>
            <div className={account.label}>
              <SkeletonLine width={112} />
            </div>
            <SkeletonLine className={account.figure} width={220} />
            <div className={account.under}>
              <SkeletonLine width={176} />
            </div>
          </div>
          <div className={account.chart}>
            <SkeletonBox shape="chart" height={192} />
          </div>
        </div>
        <Card title={<SkeletonLine width={88} />}>
          <TransactionListSkeleton days={[1, 1, 2]} />
        </Card>
      </div>
    </ScreenSkeleton>
  )
}
