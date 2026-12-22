import { Card, Skeleton, SkeletonRows } from '@/ui/kit/index.ts'
import { cs } from '@/ui/messages.ts'
import styles from './categories.module.scss'
import { KIND_TINT } from './tint.ts'

/** Kategorie still loading. Both cards are always there, so their headings are real already. */
export function CategoriesSkeleton() {
  return (
    <div className={styles.columns}>
      <Card tint={KIND_TINT.expense} title={cs.categories.expense}>
        <Skeleton>
          <SkeletonRows count={4} lead />
        </Skeleton>
      </Card>
      <Card tint={KIND_TINT.income} title={cs.categories.income}>
        <Skeleton announce={false}>
          <SkeletonRows count={2} lead />
        </Skeleton>
      </Card>
    </div>
  )
}
