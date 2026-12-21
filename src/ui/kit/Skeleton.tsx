import {
  Skeleton as SubfloorSkeleton,
  SkeletonBox,
  SkeletonLine,
} from '@subfloor/react'
import type { ComponentProps } from 'react'
import { cs } from '@/ui/messages.ts'
import { Row, RowList } from './Row.tsx'
import styles from './Skeleton.module.scss'

export { SkeletonBox, SkeletonLine }

/**
 * Content still loading: grey shapes laid out as the content will be, read out once as
 * "Načítání…". Subfloor's Skeleton (ADR 0007). Keep headings already known outside it, and give
 * every skeleton on a screen but the first `announce={false}`.
 */
export function Skeleton(props: ComponentProps<typeof SubfloorSkeleton>) {
  return <SubfloorSkeleton label={cs.common.loading} {...props} />
}

/** A button still loading, `width` pixels wide. */
export function SkeletonButton({ width }: { width: number }) {
  return <SkeletonBox width={width} className={styles.button} />
}

/** List rows still loading, in the kit Row's own layout. Put it inside a Skeleton. */
export function SkeletonRows({
  count,
  lead = false,
  meta = false,
  trail = false,
}: {
  count: number
  /** With an icon, as categories and transactions have. */
  lead?: boolean
  /** With a second line of text. */
  meta?: boolean
  /** With an amount at the end. */
  trail?: boolean
}) {
  return (
    // The shapes are hidden from screen readers; so is the list around them.
    <div aria-hidden="true">
      <RowList>
        {Array.from({ length: count }, (_, index) => (
          <li key={index}>
            <Row
              lead={
                lead && (
                  <SkeletonBox
                    width={36}
                    height={36}
                    className={styles.glyph}
                  />
                )
              }
              title={<SkeletonLine width={index % 2 ? '45%' : '60%'} />}
              meta={meta && <SkeletonLine width="35%" />}
              trail={trail && <SkeletonLine width={72} />}
            />
          </li>
        ))}
      </RowList>
    </div>
  )
}
