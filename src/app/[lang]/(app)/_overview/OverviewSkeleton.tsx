import { SkeletonBox, SkeletonRows } from '@/ui/kit/index.ts'
import { ScreenSkeleton } from '../_shell/ScreenSkeleton.tsx'

/** Přehled still loading: the everyday balance, net worth and the accounts. */
export function OverviewSkeleton() {
  return (
    <ScreenSkeleton>
      <SkeletonBox height={220} />
      <SkeletonBox height={48} />
      <SkeletonRows count={4} lead meta trail />
    </ScreenSkeleton>
  )
}
