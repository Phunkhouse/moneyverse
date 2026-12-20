import type { ButtonHTMLAttributes } from 'react'
import styles from './ActionChip.module.scss'

/**
 * A chip that does something rather than choose ("Další…", "+ Nová"): our own, drawn from
 * Subfloor's chip tokens, as consumer-rules.md asks. A choice among chips is `ChoiceChips`.
 */
export function ActionChip({
  className,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'>) {
  return (
    <button
      type="button"
      className={[styles.chip, className].filter(Boolean).join(' ')}
      {...rest}
    />
  )
}
