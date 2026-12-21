import {
  Card,
  SkeletonBox,
  SkeletonButton,
  SkeletonLine,
  SkeletonRows,
} from '@/ui/kit/index.ts'
import { TransactionListSkeleton } from '../_quickadd/TransactionListSkeleton.tsx'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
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
            <SkeletonBox height={44} className={styles.trend} />
            <SkeletonRows count={rows} lead meta trail />
          </Card>
        ))}
      </div>
    </ScreenSkeleton>
  )
}

/** One account's page still loading: its card, then its transactions or month values. */
export function AccountSkeleton() {
  return (
    <ScreenSkeleton>
      <Card>
        <div className={styles.detail}>
          <SkeletonLine className={styles.eyebrow} width={112} />
          <SkeletonLine className={styles.hero} width={136} />
          <SkeletonLine className={styles.big} width={176} />
          <SkeletonLine className={styles.muted} width={88} />
          <div className={styles.actions}>
            <SkeletonButton width={80} />
            <SkeletonButton width={101} />
          </div>
        </div>
      </Card>
      <Card title={<SkeletonLine width={88} />}>
        <TransactionListSkeleton days={[2, 1]} />
      </Card>
    </ScreenSkeleton>
  )
}
