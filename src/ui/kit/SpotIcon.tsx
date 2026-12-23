// The design's spot icons (docs/design/README.md): a line icon over an offset, half-transparent
// circle in a named colour. The drawings and most colours come from the mockups.
import type { CSSProperties, ReactNode } from 'react'
import type { IconName } from '@/server/money/types.ts'
import type { Tint } from './Card.tsx'
import styles from './SpotIcon.module.scss'

export type SpotIconName = IconName | 'transfer'

const ICONS: Record<SpotIconName, { tint: Tint; drawing: ReactNode }> = {
  // Money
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
  cash: {
    tint: 'slate',
    drawing: (
      <>
        <rect x="3" y="6" width="18" height="12" rx="2" />
        <circle cx="12" cy="12" r="2.5" />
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
  trend: { tint: 'slate', drawing: <path d="M3 17l6-6 4 4 8-8M15 7h6v6" /> },
  pie: {
    tint: 'sage',
    drawing: (
      <>
        <path d="M12 3v9h9A9 9 0 1 1 12 3z" />
        <path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
      </>
    ),
  },
  bank: {
    tint: 'slate',
    drawing: (
      <path d="M3 9l9-5.5L21 9zM5.5 12v5M10 12v5M14 12v5M18.5 12v5M3.5 20.5h17" />
    ),
  },
  safe: {
    tint: 'indigo',
    drawing: (
      <>
        <rect x="3.5" y="4" width="17" height="15" rx="2.5" />
        <circle cx="13.5" cy="11.5" r="3" />
        <path d="M13.5 8.5V7M13.5 16v-1.5M10.5 11.5H9M18 11.5h-1.5M6.5 9v1M6.5 13v1M7 19v2M17 19v2" />
      </>
    ),
  },
  gold: {
    tint: 'ochre',
    drawing: (
      <path d="M9 5h6l1.5 6h-9zM4.5 13h6L12 19H3zM13.5 13h6l1.5 6h-9z" />
    ),
  },
  percent: {
    tint: 'teal',
    drawing: (
      <>
        <path d="M18.5 5.5l-13 13" />
        <circle cx="7.5" cy="7.5" r="2.8" />
        <circle cx="16.5" cy="16.5" r="2.8" />
      </>
    ),
  },
  receipt: {
    tint: 'clay',
    drawing: (
      <path d="M6 3h12v18l-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6L6 21zM9.5 8h5M9.5 12h5" />
    ),
  },
  contract: {
    tint: 'clay',
    drawing: (
      <path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7zM14 3v4h4M9 11h6M9 16.5c1-2 2-2 2.5-.5s1.5.5 3.5 0" />
    ),
  },
  lend: {
    tint: 'clay',
    drawing: (
      <>
        <circle cx="14" cy="6" r="3" />
        <path d="M3 13h3.5c1.5 0 2.5 1.5 4 1.5H13a1.6 1.6 0 0 1 0 3.2H9.5M14.5 16.5l4.2-2.3a1.5 1.5 0 0 1 1.6 2.5L14 20.5c-1 .6-2 .6-3 .3L6.5 19.5H3" />
      </>
    ),
  },
  repeat: {
    tint: 'plum',
    drawing: (
      <path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3" />
    ),
  },
  // Food and shopping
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
  cutlery: {
    tint: 'ochre',
    drawing: (
      <path d="M7 3v18M4 3v4.5a3 3 0 0 0 6 0V3M17 21v-7M17 14h-2.5V8c0-3 1-5 2.5-5z" />
    ),
  },
  cup: {
    tint: 'ochre',
    drawing: (
      <path d="M4 9h12v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2.5M12 3.5v2.5" />
    ),
  },
  glass: {
    tint: 'rose',
    drawing: (
      <path d="M7 3h10l-.6 5.5a4.4 4.4 0 0 1-8.8 0zM12 13v7M8.5 20.5h7M7.4 7h9.2" />
    ),
  },
  bag: {
    tint: 'plum',
    drawing: <path d="M5 8h14l-1 12H6zM9 8V6.5a3 3 0 0 1 6 0V8" />,
  },
  shirt: {
    tint: 'indigo',
    drawing: (
      <path d="M8.5 4L3 7l2 4.5 2.5-1V20h9v-9.5l2.5 1L21 7l-5.5-3a3.5 3.5 0 0 1-7 0z" />
    ),
  },
  box: {
    tint: 'clay',
    drawing: (
      <path d="M4 7.5L12 3l8 4.5v9L12 21l-8-4.5zM4 7.5l8 4.5 8-4.5M12 12v9" />
    ),
  },
  gift: {
    tint: 'rose',
    drawing: (
      <>
        <rect x="3.5" y="8" width="17" height="4" rx="1" />
        <path d="M5 12v8.5h14V12M12 8v12.5M12 8C9 8 7 7 7 5.2S10.5 3 12 8c1.5-5 5-4.6 5-2.8S15 8 12 8z" />
      </>
    ),
  },
  // Home
  home: {
    tint: 'terra',
    drawing: (
      <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
    ),
  },
  key: {
    tint: 'ochre',
    drawing: (
      <>
        <circle cx="8" cy="16" r="4.5" />
        <path d="M11.2 12.8L20 4M16 8l3 3M13.5 10.5l2 2" />
      </>
    ),
  },
  building: {
    tint: 'slate',
    drawing: (
      <>
        <rect x="5" y="3" width="14" height="18" rx="1.5" />
        <path d="M9 7.5h1.5M13.5 7.5H15M9 11.5h1.5M13.5 11.5H15M10 21v-4.5h4V21" />
      </>
    ),
  },
  sofa: {
    tint: 'teal',
    drawing: (
      <path d="M6 11V8a2.5 2.5 0 0 1 2.5-2.5h7A2.5 2.5 0 0 1 18 8v3M3 12.5a2 2 0 0 1 4 0V14h10v-1.5a2 2 0 0 1 4 0V18H3zM5.5 18v2M18.5 18v2" />
    ),
  },
  wrench: {
    tint: 'stone',
    drawing: (
      <path d="M20 7.5a5 5 0 0 1-6.7 4.7L7 18.5A2.1 2.1 0 0 1 4 15.5l6.3-6.3A5 5 0 0 1 16.5 4l-3 3 .5 2.5 2.5.5z" />
    ),
  },
  bolt: { tint: 'ochre', drawing: <path d="M13 3 5 14h6l-1 7 8-11h-6z" /> },
  drop: {
    tint: 'sky',
    drawing: (
      <path d="M12 3.5c3.5 4 6 7 6 10.5a6 6 0 0 1-12 0c0-3.5 2.5-6.5 6-10.5z" />
    ),
  },
  flame: {
    tint: 'terra',
    drawing: (
      <path d="M12 21a6.5 6.5 0 0 1-6.5-6.5c0-3 2-4.5 3-6.5 1 .8 1.5 1.7 1.7 2.8C11.5 9 12 6 11 3c4 1.5 7.5 6 7.5 11.5A6.5 6.5 0 0 1 12 21z" />
    ),
  },
  plant: {
    tint: 'olive',
    drawing: (
      <path d="M7 15h10l-1.2 6H8.2zM12 15V9M12 11c-4 0-6-2-6-5.5 4 0 6 2 6 5.5zM12 9c0-3.5 2-5.5 6-5.5C18 7 16 9 12 9z" />
    ),
  },
  paw: {
    tint: 'clay',
    drawing: (
      <>
        <path d="M12 12.5c2.8 0 5 2.6 5 4.9 0 1.5-1 2.3-2.2 2.3-1 0-1.8-.6-2.8-.6s-1.8.6-2.8.6C8 19.7 7 18.9 7 17.4c0-2.3 2.2-4.9 5-4.9z" />
        <circle cx="5" cy="11.5" r="1.6" />
        <circle cx="9.3" cy="6.8" r="1.7" />
        <circle cx="14.7" cy="6.8" r="1.7" />
        <circle cx="19" cy="11.5" r="1.6" />
      </>
    ),
  },
  // Travel
  car: {
    tint: 'slate',
    drawing: (
      <path d="M3.5 17v-4l2-1.5L7.5 6.5h9l2 5 2 1.5v4zM5.5 11.5h13M5.5 17v2M18.5 17v2M7 14.3h1.5M15.5 14.3H17" />
    ),
  },
  fuel: {
    tint: 'olive',
    drawing: (
      <path d="M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M3.5 21h12M5 10.5h9M14 13h1.5a1.5 1.5 0 0 1 1.5 1.5V17a1.5 1.5 0 0 0 3 0V9l-3-3" />
    ),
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
  bike: {
    tint: 'sage',
    drawing: (
      <>
        <circle cx="6" cy="16" r="3.8" />
        <circle cx="18" cy="16" r="3.8" />
        <path d="M6 16l3.5-7h6L18 16M9.5 9l3 7H6M15.5 9L12.5 16M8 9h3M15.5 9l-.8-2.5H17" />
      </>
    ),
  },
  plane: {
    tint: 'sky',
    drawing: (
      <path d="M12 2.8c1 0 1.6 1.2 1.6 2.7v4L21 14v2l-7.4-2.2v4l2.2 1.7V21L12 20l-3.8 1v-1.5l2.2-1.7v-4L3 16v-2l7.4-4.5v-4c0-1.5.6-2.7 1.6-2.7z" />
    ),
  },
  suitcase: {
    tint: 'terra',
    drawing: (
      <>
        <rect x="5" y="7" width="14" height="12" rx="2" />
        <path d="M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7M9.5 10.5v5M14.5 10.5v5M8 19v2M16 19v2" />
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
  // Health and family
  heart: {
    tint: 'terra',
    drawing: (
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
    ),
  },
  medical: {
    tint: 'teal',
    drawing: <path d="M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z" />,
  },
  pill: {
    tint: 'rose',
    drawing: (
      <path d="M5 12l7-7a4.95 4.95 0 0 1 7 7l-7 7a4.95 4.95 0 0 1-7-7zM8.5 8.5l7 7" />
    ),
  },
  scissors: {
    tint: 'plum',
    drawing: (
      <>
        <circle cx="6.5" cy="6.5" r="2.8" />
        <circle cx="6.5" cy="17.5" r="2.8" />
        <path d="M9 8l11 8.5M9 16l11-8.5" />
      </>
    ),
  },
  dumbbell: {
    tint: 'indigo',
    drawing: (
      <>
        <rect x="5" y="6.5" width="3.5" height="11" rx="1.2" />
        <rect x="15.5" y="6.5" width="3.5" height="11" rx="1.2" />
        <path d="M8.5 12h7M2.5 10v4M21.5 10v4" />
      </>
    ),
  },
  people: {
    tint: 'sky',
    drawing: (
      <>
        <circle cx="9" cy="8" r="3.3" />
        <path d="M3 20c0-4 2.5-6.5 6-6.5s6 2.5 6 6.5M15.5 5a3.3 3.3 0 0 1 0 6M17.5 14c2.3.8 3.5 3 3.5 6" />
      </>
    ),
  },
  pram: {
    tint: 'rose',
    drawing: (
      <>
        <path d="M4 11h15a7.5 7.5 0 0 1-15 0zM12 11V4a7.5 7.5 0 0 1 7 7M4 11L3 7.5H1.5" />
        <circle cx="8.5" cy="20" r="1.3" />
        <circle cx="15" cy="20" r="1.3" />
      </>
    ),
  },
  umbrella: {
    tint: 'plum',
    drawing: <path d="M3 12a9 9 0 0 1 18 0zM12 12v6a2 2 0 0 1-4 0" />,
  },
  shield: {
    tint: 'slate',
    drawing: <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />,
  },
  // Work and free time
  briefcase: {
    tint: 'clay',
    drawing: (
      <>
        <rect x="3" y="7.5" width="18" height="12" rx="2" />
        <path d="M9 7.5V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 12.5h18M12 11.5v2" />
      </>
    ),
  },
  school: {
    tint: 'indigo',
    drawing: (
      <path d="M2.5 9.5L12 5l9.5 4.5L12 14zM6.5 11.5V16c1.5 1.5 3.5 2 5.5 2s4-.5 5.5-2v-4.5M21.5 9.5V15" />
    ),
  },
  book: {
    tint: 'teal',
    drawing: (
      <path d="M12 6.5C10 5 7 4.5 3.5 4.5v14C7 18.5 10 19 12 20.5c2-1.5 5-2 8.5-2v-14C17 4.5 14 5 12 6.5zM12 6.5v14" />
    ),
  },
  laptop: {
    tint: 'slate',
    drawing: (
      <>
        <rect x="5" y="5" width="14" height="10" rx="1.5" />
        <path d="M2.5 18.5h19" />
      </>
    ),
  },
  phone: {
    tint: 'sky',
    drawing: (
      <>
        <rect x="7" y="3" width="10" height="18" rx="2.2" />
        <path d="M11 17.8h2" />
      </>
    ),
  },
  cloud: {
    tint: 'sky',
    drawing: (
      <path d="M7 18.5a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5 3.8 3.8 0 0 1-.5 7.5z" />
    ),
  },
  gamepad: {
    tint: 'indigo',
    drawing: (
      <path d="M7.5 7h9a5 5 0 0 1 4.8 4l.7 4.5a2.5 2.5 0 0 1-4.5 1.7L15.5 15h-7l-2 2.2A2.5 2.5 0 0 1 2 15.5L2.7 11a5 5 0 0 1 4.8-4zM8 9.5v3M6.5 11h3M15 11.2h.01M17.5 10.5h.01" />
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
  music: {
    tint: 'rose',
    drawing: (
      <>
        <path d="M9 17.5V5.5l11-2v12" />
        <circle cx="6.5" cy="17.5" r="2.5" />
        <circle cx="17.5" cy="15.5" r="2.5" />
      </>
    ),
  },
  camera: {
    tint: 'stone',
    drawing: (
      <>
        <path d="M4 7.5h3.5L9 5h6l1.5 2.5H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1z" />
        <circle cx="12" cy="13" r="3.5" />
      </>
    ),
  },
  // Other
  tag: {
    tint: 'sage',
    drawing: (
      <>
        <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" />
        <circle cx="8" cy="8" r="1.5" />
      </>
    ),
  },
  star: {
    tint: 'ochre',
    drawing: (
      <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z" />
    ),
  },
  flag: {
    tint: 'terra',
    drawing: <path d="M5.5 21V4c4-2 8 2 13 0v9.5c-5 2-9-2-13 0" />,
  },
  dots: {
    tint: 'stone',
    drawing: <path strokeWidth={3.2} d="M5.5 12h.01M12 12h.01M18.5 12h.01" />,
  },
  // Transfers, which have no category
  transfer: { tint: 'slate', drawing: <path d="M4 8h15l-4-4M20 16H5l4 4" /> },
}

/** A category icon's colour, for a chart beside it. */
export const categoryTint = (name: IconName): Tint =>
  ICONS[name]?.tint ?? 'sage'

type Props =
  { name: IconName | 'transfer'; tint?: Tint } | { name: IconName; tint: Tint }

/** The icon of a category, account or transfer in a row. Decorative: the row names it. */
export function SpotIcon({ name, tint }: Props) {
  // A name this version does not know (written by a newer one) shows as the tag.
  const icon = ICONS[name] ?? ICONS.tag
  return (
    <span
      className={styles.spot}
      style={
        { '--tint': `var(--${tint ?? icon.tint ?? 'sage'})` } as CSSProperties
      }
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
        {icon.drawing}
      </svg>
    </span>
  )
}
