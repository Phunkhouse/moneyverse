import {
  Skeleton as SubfloorSkeleton,
  SkeletonBox as SubfloorBox,
  SkeletonLine as SubfloorLine,
} from '@subfloor/react'
import type { ComponentProps } from 'react'
import { useWords } from '#words'
import type { Tint } from './Card.tsx'
import { Row, RowList } from './Row.tsx'
import styles from './Skeleton.module.scss'

/**
 * Content still loading: grey shapes laid out as the content will be, read out once as
 * "Načítání…". Subfloor's Skeleton (ADR 0007). Keep headings already known outside it, and give
 * every skeleton on a screen but the first `announce={false}`.
 */
export function Skeleton(props: ComponentProps<typeof SubfloorSkeleton>) {
  const { t } = useWords()

  return <SubfloorSkeleton label={t.common.loading} {...props} />
}

const classes = (...names: (string | undefined)[]) =>
  names.filter(Boolean).join(' ')

/** A line of text still loading: a pill as high as the text around it. */
export function SkeletonLine({
  className,
  ...rest
}: ComponentProps<typeof SubfloorLine>) {
  return <SubfloorLine className={classes(styles.line, className)} {...rest} />
}

/** What a box stands for, which decides its corners. */
type Shape = 'card' | 'tile' | 'field' | 'chart' | 'button' | 'round' | 'leaf'

/** Anything but text still loading. Its corners are set here only, never on a screen. */
export function SkeletonBox({
  shape = 'card',
  className,
  ...rest
}: Omit<ComponentProps<typeof SubfloorBox>, 'shape'> & { shape?: Shape }) {
  return <SubfloorBox className={classes(styles[shape], className)} {...rest} />
}

/** A button still loading, `width` pixels wide. */
export function SkeletonButton({
  width,
  pill = false,
}: {
  width: number
  /** As a card's `pill` Button. */
  pill?: boolean
}) {
  return (
    <SkeletonBox shape="button" width={width} height={pill ? 32 : undefined} />
  )
}

/** List rows still loading, in the kit Row's own layout. Put it inside a Skeleton. */
export function SkeletonRows({
  count,
  lead = false,
  leaf = false,
  meta = 0,
  trail = false,
  trailSub = false,
  raised = false,
  tint,
}: {
  count: number
  /** With an icon, as categories, transactions and accounts have. */
  lead?: boolean
  /** With a date's leaf instead, as recurring payments have. */
  leaf?: boolean
  /** How many smaller lines are under the title. */
  meta?: 0 | 1 | 2
  /** With an amount at the end. */
  trail?: boolean
  /** With a smaller line under the amount. */
  trailSub?: boolean
  /** On grounds of their own, as Row has them. */
  raised?: boolean
  tint?: Tint
}) {
  return (
    // The shapes are hidden from screen readers; so is the list around them.
    <div aria-hidden="true">
      <RowList tinted={raised || tint !== undefined}>
        {Array.from({ length: count }, (_, index) => (
          <li key={index}>
            <Row
              raised={raised}
              tint={tint}
              lead={
                leaf ? (
                  <SkeletonBox shape="leaf" />
                ) : (
                  lead && <SkeletonBox shape="round" width={38} height={38} />
                )
              }
              title={<SkeletonLine width={index % 2 ? '45%' : '60%'} />}
              meta={
                meta > 0 && (
                  <>
                    <SkeletonLine width="35%" />
                    {meta > 1 && <SkeletonLine width="50%" />}
                  </>
                )
              }
              trail={trail && <SkeletonLine width={72} />}
              trailSub={trailSub && <SkeletonLine width={56} />}
            />
          </li>
        ))}
      </RowList>
    </div>
  )
}
