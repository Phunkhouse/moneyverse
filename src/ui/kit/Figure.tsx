import { splitAmount } from '../format.ts'
import styles from './Figure.module.scss'

/** A formatted amount as a large figure's parts, in spans or, in a drawing, tspans. */
export function FigureParts({
  text,
  as: Part = 'span',
  unitClassName = '',
}: {
  text: string
  /** For the currency after the digits. */
  unitClassName?: string
  as?: 'span' | 'tspan'
}) {
  const { sign, before, whole, decimals, after } = splitAmount(text)
  return (
    <>
      {sign}
      {before && <Part className={styles.unit}>{before}</Part>}
      {whole}
      {decimals && <Part className={styles.quiet}>{decimals}</Part>}
      {after && (
        <Part className={`${styles.unit} ${styles.after} ${unitClassName}`}>
          {after}
        </Part>
      )}
    </>
  )
}

/**
 * A formatted amount as a large figure: the decimals and the currency small and quiet. The size is
 * the parent's, which includes the `figure.type` mixin. A screen reader gets the amount in one piece.
 */
export function Figure({
  text,
  unitClassName,
}: {
  text: string
  unitClassName?: string
}) {
  return (
    <span className={styles.figure}>
      <span className={styles.whole}>{text}</span>
      <span className={styles.parts} aria-hidden="true">
        <FigureParts text={text} unitClassName={unitClassName} />
      </span>
    </span>
  )
}
