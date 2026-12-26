import { Card, Skeleton, SkeletonRows } from '@/ui/kit/index.ts'
import { useWords } from '#words'
import styles from './categories.module.scss'
import { KIND_TINT } from './tint.ts'

/** Kategorie still loading. Both cards are always there, so their headings are real already. */
export function CategoriesSkeleton() {
  const { t } = useWords()

  return (
    <div className={styles.columns}>
      <Card tint={KIND_TINT.expense} title={t.categories.expense}>
        <Skeleton>
          <SkeletonRows count={8} lead raised />
        </Skeleton>
      </Card>
      <Card tint={KIND_TINT.income} title={t.categories.income}>
        <Skeleton announce={false}>
          <SkeletonRows count={3} lead raised />
        </Skeleton>
      </Card>
    </div>
  )
}
