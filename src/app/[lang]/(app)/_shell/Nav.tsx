'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { withoutLanguage } from '@/server/language.ts'
import { Brand } from '@/ui/brand/Brand.tsx'
import { IconButton } from '@/ui/kit/IconButton.tsx'
import {
  AccountsIcon,
  ChartsIcon,
  GearIcon,
  HomeIcon,
  ListIcon,
  PlanIcon,
  PlusIcon,
} from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import styles from './Nav.module.scss'

type Item = {
  href: string
  name:
    'overview' | 'transactions' | 'accounts' | 'plan' | 'charts' | 'settings'
  icon: ReactNode
}

const items: Item[] = [
  { href: '/', name: 'overview', icon: <HomeIcon /> },
  { href: '/transactions', name: 'transactions', icon: <ListIcon /> },
  { href: '/accounts', name: 'accounts', icon: <AccountsIcon /> },
  { href: '/plan', name: 'plan', icon: <PlanIcon /> },
  { href: '/charts', name: 'charts', icon: <ChartsIcon /> },
]

/** In the header only: on phones the gear is in each screen's top row (Screen). */
const settings: Item = {
  href: '/settings',
  name: 'settings',
  icon: <GearIcon />,
}

/** Screens inside Settings whose addresses do not say so. */
const IN_SETTINGS = ['/categories', '/data']

function isCurrent(pathname: string, href: string) {
  if (href === settings.href && IN_SETTINGS.includes(pathname)) return true
  return href === '/'
    ? pathname === '/'
    : pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * The navigation with the current tab marked. Reading the URL waits for the request on dynamic
 * routes such as /accounts/[id], so AppShell renders it inside <Suspense> with NavBar as fallback.
 */
export function CurrentNav() {
  // On the server this has the language in it, in the browser it does not.
  return <NavBar pathname={withoutLanguage(usePathname())} />
}

/**
 * On phones a dock that floats at the bottom, with a round + beside it; from 760 px a header with
 * the same icons in its middle. Neither shows names: they are read, and in the header a tooltip.
 */
export function NavBar({ pathname }: { pathname: string | null }) {
  const { t } = useWords()

  const link = (item: Item, className = '') => (
    <Link
      key={item.href}
      href={item.href}
      className={`${styles.link} ${styles.tipped} ${className}`}
      aria-current={
        pathname && isCurrent(pathname, item.href) ? 'page' : undefined
      }
    >
      {item.icon}
      <span className={styles.tip}>{t.nav[item.name]}</span>
    </Link>
  )
  return (
    <nav className={styles.nav} aria-label={t.nav.label}>
      <Link href="/" className={styles.brand} aria-label={t.nav.home}>
        <Brand />
      </Link>
      <div className={styles.dock}>{items.map((item) => link(item))}</div>
      <div className={styles.end}>
        {link(settings, styles.settings)}
        <AddButton />
      </div>
    </nav>
  )
}

/** The round +, which opens quick add; it waits until quick add has its data. */
function AddButton() {
  const { t } = useWords()
  const { data, open } = useQuickAdd()

  return (
    <span className={`${styles.addSpot} ${styles.tipped}`}>
      <IconButton
        className={styles.add}
        label={t.nav.add}
        title=""
        aria-disabled={data ? undefined : 'true'}
        onClick={() => data && open()}
      >
        <PlusIcon />
      </IconButton>
      <span className={styles.tip} aria-hidden="true">
        {t.nav.add}
      </span>
    </span>
  )
}
