import type { ReactNode } from 'react'
import { Skeleton } from '@/ui/kit/index.ts'
import styles from './Screen.module.scss'

/** A whole screen's content still loading, spaced as Screen spaces the content itself. */
export function ScreenSkeleton({ children }: { children: ReactNode }) {
  return <Skeleton className={styles.loading}>{children}</Skeleton>
}
