'use client'

import { ButtonLink as SubfloorButtonLink } from '@subfloor/react'
import Link from 'next/link'
import type { ComponentPropsWithRef, ReactNode } from 'react'
import styles from './ButtonLink.module.scss'

type Props = Omit<ComponentPropsWithRef<'a'>, 'href' | 'aria-label'> & {
  href: string
  children: ReactNode
  /** A plain `<a>` instead of the router's link, for a download or another site. */
  external?: boolean
} & (
    | {
        /** As Button's: `primary`, `ghost` or `danger`. */
        variant?: 'primary' | 'ghost' | 'danger'
        block?: boolean
        label?: undefined
      }
    | {
        /** Round and ghost, with only an icon: `label` is its name. */
        label: string
        variant?: undefined
        block?: undefined
      }
  )

const VARIANT = {
  primary: 'primary',
  ghost: 'secondary',
  danger: 'danger',
} as const

/** A link that looks like a Button, on Subfloor's ButtonLink (ADR 0007). */
export function ButtonLink({
  variant = 'primary',
  block = false,
  label,
  external = false,
  className,
  ...rest
}: Props) {
  const renderLink = external
    ? undefined
    : (props: ComponentPropsWithRef<'a'> & { href: string }) => (
        <Link {...props} />
      )
  const classes = (...names: (string | false | undefined)[]) =>
    names.filter(Boolean).join(' ')
  return label ? (
    <SubfloorButtonLink
      {...rest}
      iconOnly
      aria-label={label}
      title={label}
      variant="secondary"
      renderLink={renderLink}
      className={classes(styles.icon, className)}
    />
  ) : (
    <SubfloorButtonLink
      {...rest}
      variant={VARIANT[variant]}
      renderLink={renderLink}
      className={classes(styles.link, block && styles.block, className)}
    />
  )
}
