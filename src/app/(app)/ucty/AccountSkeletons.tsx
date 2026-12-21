import {
  Card,
  SkeletonButton,
  SkeletonLine,
  SkeletonRows,
} from '@/ui/kit/index.ts'
import { TransactionListSkeleton } from '../_quickadd/TransactionListSkeleton.tsx'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'
import styles from './accounts.module.scss'

/** Účty still loading. Its cards depend on the user's accounts, so no heading is known yet. */
export function AccountsSkeleton() {
  return (
    <ScreenSkeleton>
      <div className={styles.toolbar}>
        <SkeletonButton width={119} />
      </div>
      <Card>
        <div className={styles.summary}>
          <div>
            <SkeletonLine className={styles.eyebrow} width={72} />
            <SkeletonLine className={styles.hero} width={120} />
          </div>
          <div>
            <SkeletonLine className={styles.eyebrow} width={56} />
            <SkeletonLine className={styles.figure} width={88} />
          </div>
          <div>
            <SkeletonLine className={styles.eyebrow} width={40} />
            <SkeletonLine className={styles.figure} width={73} />
          </div>
        </div>
      </Card>
      <div className={styles.groups}>
        {[2, 1].map((rows, index) => (
          <Card key={index} title={<SkeletonLine width={96} />}>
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
