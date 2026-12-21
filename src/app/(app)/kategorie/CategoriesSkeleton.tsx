import { Card, Skeleton, SkeletonButton, SkeletonRows } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import styles from './categories.module.scss'

/** Kategorie still loading. Both cards are always there, so their headings are real already. */
export function CategoriesSkeleton() {
  return (
    <>
      <Skeleton className={styles.toolbar}>
        <SkeletonButton width={146} />
      </Skeleton>
      <div className={styles.columns}>
        <Card title={cs.categories.expense}>
          <Skeleton announce={false}>
            <SkeletonRows count={4} lead />
          </Skeleton>
        </Card>
        <Card title={cs.categories.income}>
          <Skeleton announce={false}>
            <SkeletonRows count={2} lead />
          </Skeleton>
        </Card>
      </div>
    </>
  )
}
