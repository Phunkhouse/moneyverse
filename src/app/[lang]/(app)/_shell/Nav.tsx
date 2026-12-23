'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { withoutLanguage } from '@/server/language.ts'
import { Brand } from '@/ui/brand/Brand.tsx'
import { Button } from '@/ui/kit/Button.tsx'
import { IconButton } from '@/ui/kit/IconButton.tsx'
import {
  AccountsIcon,
  ChartsIcon,
  HomeIcon,
  PlanIcon,
  PlusIcon,
} from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { useQuickAdd } from '../_quickadd/QuickAddProvider.tsx'
import styles from './Nav.module.scss'

type Item = {
  href: string
  name: 'overview' | 'accounts' | 'plan' | 'charts'
  icon: ReactNode
}

const items: Item[] = [
  { href: '/', name: 'overview', icon: <HomeIcon /> },
  { href: '/accounts', name: 'accounts', icon: <AccountsIcon /> },
  { href: '/plan', name: 'plan', icon: <PlanIcon /> },
  { href: '/charts', name: 'charts', icon: <ChartsIcon /> },
]

function isCurrent(pathname: string, href: string) {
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

/** Bottom bar of icons around a round + on phones; from 760 px a header with labelled pills. */
export function NavBar({ pathname }: { pathname: string | null }) {
  const { t } = useWords()

  const link = (item: Item) => (
    <Link
      key={item.href}
      href={item.href}
      className={styles.link}
      aria-current={
        pathname && isCurrent(pathname, item.href) ? 'page' : undefined
      }
    >
      {item.icon}
      <span className={styles.label}>{t.nav[item.name]}</span>
    </Link>
  )
  return (
    <nav className={styles.nav} aria-label={t.nav.label}>
      <div className={styles.brand}>
        <Brand />
      </div>
      {items.map(link)}
      <AddButton />
    </nav>
  )
}

/** Opens quick add; waits until quick add has its data. */
function useAdd() {
  const { data, open } = useQuickAdd()
  return {
    'aria-disabled': data ? undefined : ('true' as const),
    onClick: () => data && open(),
  }
}

/** The round +: in the middle of the phone's bar, at the header's right end from 760 px. */
function AddButton() {
  const { t } = useWords()

  return (
    <IconButton className={styles.add} label={t.nav.add} {...useAdd()}>
      <PlusIcon />
    </IconButton>
  )
}

/** "Přidat transakci" in Přehled's top bar, on phones only: the header has its own +. */
export function AddPill() {
  const { t } = useWords()

  return (
    <Button className={styles.pill} {...useAdd()}>
      <PlusIcon />
      <span className={styles.pillLabel}>{t.nav.add}</span>
    </Button>
  )
}
