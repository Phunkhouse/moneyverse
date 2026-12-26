import type { CSSProperties } from 'react'
import { SkeletonBox, SkeletonLine } from '../kit/Skeleton.tsx'
import styles from './SpendingBlocks.module.scss'

/** Left, top, width and height in percent: a large block and three smaller ones, as most months have. */
const NARROW = [
  [0, 0, 100, 50],
  [0, 50, 40, 50],
  [40, 50, 30, 50],
  [70, 50, 30, 50],
]
const WIDE = [
  [0, 0, 58, 100],
  [58, 0, 42, 45],
  [58, 45, 21, 55],
  [79, 45, 21, 55],
]

const placeOf = (prefix: string, [x, y, width, height]: number[]) => ({
  [`--${prefix}-x`]: `${x}%`,
  [`--${prefix}-y`]: `${y}%`,
  [`--${prefix}-width`]: `${width}%`,
  [`--${prefix}-height`]: `${height}%`,
})

/** SpendingBlocks still loading, in its own layout. */
export function SpendingBlocksSkeleton() {
  return (
    <div className={styles.container} aria-hidden="true">
      <div className={styles.card}>
        <div className={styles.total}>
          <div
            className={styles.figure}
            style={{ '--ems': 4 } as CSSProperties}
          >
            <SkeletonLine width={150} />
          </div>
          <div className={styles.of}>
            <SkeletonLine width={88} />
          </div>
        </div>
        <ul
          className={styles.blocks}
          style={{ '--narrow': '250px', '--wide': '250px' } as CSSProperties}
        >
          {NARROW.map((narrow, i) => (
            <li
              key={i}
              style={
                {
                  ...placeOf('narrow', narrow),
                  ...placeOf('wide', WIDE[i]),
                } as CSSProperties
              }
            >
              <SkeletonBox shape="tile" height="100%" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
