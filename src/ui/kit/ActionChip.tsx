import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './ActionChip.module.scss'

/**
 * A chip that does something rather than choose, such as closing a search with its category: our
 * own, drawn from Subfloor's chip tokens, as consumer-rules.md asks. A choice among chips is
 * `ChoiceChips`.
 */
export function ActionChip({
  className,
  icon,
  children,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & {
  /** A spot icon before the words, as on `ChoiceChips`. */
  icon?: ReactNode
}) {
  return (
    <button
      type="button"
      className={[styles.chip, icon && styles.withIcon, className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {icon}
      <span>{children}</span>
    </button>
  )
}
