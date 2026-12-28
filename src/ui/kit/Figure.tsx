import { splitAmount } from '../format.ts'
import styles from './Figure.module.scss'

/**
 * About how wide a figure is, in its own font sizes and never too little: digits, marks and the
 * small parts. Fitted to Geist's digits and DM Sans, so measure again when either font changes.
 */
export function figureEms(text: string) {
  const { sign, before, whole, decimals, after } = splitAmount(text)
  const digits = whole.replace(/[^\d•]/g, '').length
  return (
    (sign.length + digits) * 0.62 +
    (whole.length - digits) * 0.3 +
    `${before}${decimals}${after}`.length * 0.36
  )
}

/** A formatted amount as a large figure's parts. */
export function FigureParts({
  text,
  unitClassName = '',
}: {
  text: string
  /** For the currency after the digits. */
  unitClassName?: string
}) {
  const { sign, before, whole, decimals, after } = splitAmount(text)
  return (
    <>
      {sign}
      {before && <span className={styles.unit}>{before}</span>}
      {whole}
      {decimals && <span className={styles.quiet}>{decimals}</span>}
      {after && (
        <span className={`${styles.unit} ${styles.after} ${unitClassName}`}>
          {after}
        </span>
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
