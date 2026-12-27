import { Skeleton, SkeletonLine } from '@/ui/kit/index.ts'
import styles from './devices.module.scss'

/** Devices still loading: a device and a passkey, which everyone has. */
export function DevicesSkeleton() {
  return (
    <Skeleton className={styles.sections}>
      {[0, 1].map((section) => (
        <div key={section} className={styles.shape}>
          <SkeletonLine width={128} />
          <SkeletonLine width={176} />
          <SkeletonLine width={96} />
        </div>
      ))}
    </Skeleton>
  )
}
