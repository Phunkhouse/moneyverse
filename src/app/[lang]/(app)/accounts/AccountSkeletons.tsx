import {
  Card,
  SkeletonBox,
  SkeletonLine,
  SkeletonRows,
} from '@/ui/kit/index.ts'
import { TransactionListSkeleton } from '../_quickadd/TransactionListSkeleton.tsx'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import account from './[id]/account.module.scss'
import styles from './accounts.module.scss'

/** Účty still loading: net worth with its ring, then groups. */
export function AccountsSkeleton() {
  return (
    <ScreenSkeleton>
      <div className={styles.columns}>
        <Card hero>
          <SkeletonLine className={styles.eyebrow} width={72} />
          <SkeletonLine className={styles.worth} width={220} />
          <SkeletonLine width={184} />
          <div className={styles.composition}>
            <SkeletonBox width={140} height={140} className={styles.ring} />
            <ul>
              {[72, 56, 64].map((width) => (
                <li key={width}>
                  <SkeletonLine width={width} />
                </li>
              ))}
            </ul>
          </div>
        </Card>
        {[3, 1].map((rows, index) => (
          <Card key={index} className={styles.group}>
            <SkeletonLine width={96} />
            <SkeletonLine className={styles.groupTotal} width={136} />
            <div className={styles.trend}>
              <SkeletonBox height={94} />
            </div>
            <SkeletonRows count={rows} lead meta trail />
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
          <SkeletonBox height={214} className={account.skeletonChart} />
        </div>
        <Card title={<SkeletonLine width={88} />}>
          <TransactionListSkeleton days={[2, 1]} />
        </Card>
      </div>
    </ScreenSkeleton>
  )
}
