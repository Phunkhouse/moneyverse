import { CURRENCIES } from '@/server/money/types.ts'
import { Skeleton, SkeletonBox, SkeletonLine } from '@/ui/kit/index.ts'
import styles from './currency.module.scss'

/** CurrencySetting still loading: its picture and a coin for each currency. */
export function CurrencySkeleton() {
  return (
    <Skeleton className={styles.shapes}>
      <SkeletonBox className={styles.pictureShape} />
      <div className={`${styles.choice} ${styles.coinShapes}`}>
        {CURRENCIES.map((currency) => (
          <div key={currency}>
            <SkeletonBox shape="round" width={64} height={64} />
            <SkeletonLine width={48} />
          </div>
        ))}
      </div>
    </Skeleton>
  )
}
