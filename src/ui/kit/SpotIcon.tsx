// The design's spot icons (docs/design/README.md): a line icon over an offset, half-transparent
// circle in a named colour. The drawings and most colours come from the mockups.
import type { CSSProperties, ReactNode } from 'react'
import type { AccountType, CategoryIcon } from '@/server/money/types.ts'
import type { Tint } from './Card.tsx'
import styles from './SpotIcon.module.scss'

type AccountIcon =
  'wallet' | 'card' | 'euro' | 'piggy' | 'trend' | 'pie' | 'coin' | 'umbrella'
export type SpotIconName = CategoryIcon | AccountIcon | 'transfer'

const ICONS: Record<SpotIconName, { tint: Tint; drawing: ReactNode }> = {
  // Categories
  tag: {
    tint: 'sage',
    drawing: (
      <>
        <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" />
        <circle cx="8" cy="8" r="1.5" />
      </>
    ),
  },
  cart: {
    tint: 'sage',
    drawing: (
      <>
        <path d="M3 4h2l2.4 11h10.2L20 8H6.2" />
        <circle cx="9.5" cy="19.5" r="1.4" />
        <circle cx="17" cy="19.5" r="1.4" />
      </>
    ),
  },
  cup: {
    tint: 'ochre',
    drawing: (
      <path d="M4 9h12v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2.5M12 3.5v2.5" />
    ),
  },
  bag: {
    tint: 'plum',
    drawing: <path d="M5 8h14l-1 12H6zM9 8V6.5a3 3 0 0 1 6 0V8" />,
  },
  home: {
    tint: 'terra',
    drawing: (
      <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    ),
  },
  bolt: {
    tint: 'ochre',
    drawing: <path d="M13 3 5 14h6l-1 7 8-11h-6z" />,
  },
  train: {
    tint: 'slate',
    drawing: (
      <>
        <rect x="6" y="3" width="12" height="13" rx="3" />
        <path d="M6 10h12M9 20l1.5-4M15 20l-1.5-4" />
      </>
    ),
  },
  globe: {
    tint: 'sage',
    drawing: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" />
      </>
    ),
  },
  ticket: {
    tint: 'plum',
    drawing: (
      <>
        <path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z" />
        <path d="M14 7v10" strokeDasharray="2 2" />
      </>
    ),
  },
  heart: {
    tint: 'terra',
    drawing: (
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
    ),
  },
  repeat: {
    tint: 'plum',
    drawing: (
      <path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3" />
    ),
  },
  shield: {
    tint: 'slate',
    drawing: <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />,
  },
  cash: {
    tint: 'slate',
    drawing: (
      <>
        <rect x="3" y="6" width="18" height="12" rx="2" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
  },
  // Transfers, which have no category
  transfer: {
    tint: 'slate',
    drawing: <path d="M4 8h15l-4-4M20 16H5l4 4" />,
  },
  // Accounts
  wallet: {
    tint: 'ochre',
    drawing: (
      <>
        <rect x="3" y="6" width="18" height="13" rx="3" />
        <path d="M3 10h18M16 14.5h2" />
      </>
    ),
  },
  card: {
    tint: 'terra',
    drawing: (
      <>
        <rect x="3" y="6" width="18" height="13" rx="2.5" />
        <path d="M3 10.5h18M7 15h3" />
      </>
    ),
  },
  euro: {
    tint: 'plum',
    drawing: <path d="M17 6.5A7 7 0 1 0 17 17.5M4 10.5h9M4 13.5h9" />,
  },
  piggy: {
    tint: 'sage',
    drawing: (
      <>
        <path d="M5 11a6 5 0 0 1 11-2.5h2l1 2.5v3l-2 .5-1 3h-2v-1.5H9V18H7l-1-3.2A5 5 0 0 1 5 11z" />
        <path d="M10 6.5h3" />
      </>
    ),
  },
  trend: {
    tint: 'slate',
    drawing: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />,
  },
  pie: {
    tint: 'sage',
    drawing: (
      <>
        <path d="M12 3v9h9A9 9 0 1 1 12 3z" />
        <path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
      </>
    ),
  },
  coin: {
    tint: 'ochre',
    drawing: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M10 8v8M10 8h3a2 2 0 0 1 0 4h-3h3.5a2 2 0 0 1 0 4H10M11.5 6.5v1.5M11.5 16v1.5" />
      </>
    ),
  },
  umbrella: {
    tint: 'plum',
    drawing: <path d="M3 12a9 9 0 0 1 18 0zM12 12v6a2 2 0 0 1-4 0" />,
  },
}

const ACCOUNT_ICON: Record<AccountType, AccountIcon> = {
  checking: 'wallet',
  credit_card: 'card',
  savings: 'piggy',
  brokerage: 'trend',
  crypto: 'coin',
  managed_fund: 'pie',
  retirement: 'umbrella',
}

/** An account's icon by its type; everyday money in euros has the euro sign. */
export function accountIcon(type: AccountType, currency: string): AccountIcon {
  return type === 'checking' && currency === 'EUR' ? 'euro' : ACCOUNT_ICON[type]
}

/** The named colour of an account, for its icon and the ground of its row. */
export function accountTint(type: AccountType, currency: string): Tint {
  return ICONS[accountIcon(type, currency)].tint
}

/** The icon of a category, account or transfer in a row. Decorative: the row names it. */
export function SpotIcon({ name }: { name: SpotIconName }) {
  // A name this version does not know (written by a newer one) shows as the tag.
  const { tint, drawing } = ICONS[name] ?? ICONS.tag
  return (
    <span
      className={styles.spot}
      style={{ '--tint': `var(--${tint})` } as CSSProperties}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable={false}
      >
        {drawing}
      </svg>
    </span>
  )
}
