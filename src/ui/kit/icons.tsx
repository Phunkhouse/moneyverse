// Line icons from the prototype (24 px grid, 1.8 stroke). Decorative: the control names them.
import type { SVGProps } from 'react'

const base: SVGProps<SVGSVGElement> = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
}

export const HomeIcon = () => (
  <svg {...base}>
    <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
  </svg>
)

export const AccountsIcon = () => (
  <svg {...base}>
    <rect x="3" y="6" width="18" height="13" rx="2" />
    <path d="M3 10h18M7 15h3" />
  </svg>
)

export const CalculatorIcon = () => (
  <svg {...base}>
    <rect x="5" y="3" width="14" height="18" rx="2.5" />
    <path d="M9 7.5h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" />
  </svg>
)

export const PlusIcon = () => (
  <svg {...base} strokeWidth={2.2}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const PlanIcon = () => (
  <svg {...base}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>
)

export const ChartsIcon = () => (
  <svg {...base}>
    <path d="M4 19V5M4 19h16M8 15l4-5 3 3 5-6" />
  </svg>
)

export const BackIcon = () => (
  <svg {...base} strokeWidth={2}>
    <path d="M15 18l-6-6 6-6" />
  </svg>
)

export const EditIcon = () => (
  <svg {...base} strokeWidth={2}>
    <path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM14 6.5l3.5 3.5" />
  </svg>
)

export const ListIcon = () => (
  <svg {...base}>
    <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
  </svg>
)

export const ClockIcon = () => (
  <svg {...base} strokeWidth={2}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l3 2" />
  </svg>
)

export const TagIcon = () => (
  <svg {...base}>
    <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" />
    <circle cx="8" cy="8" r="1.5" />
  </svg>
)

export const ForwardIcon = () => (
  <svg {...base}>
    <path d="M9 6l6 6-6 6" />
  </svg>
)

export const CheckIcon = () => (
  <svg {...base} strokeWidth={2}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

export const CheckCircleIcon = () => (
  <svg {...base} strokeWidth={2}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.2 12.4l2.6 2.6 5-5.6" />
  </svg>
)

/** Two lines in a circle: about equal. */
export const EqualCircleIcon = () => (
  <svg {...base} strokeWidth={2}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.5 10h7M8.5 14h7" />
  </svg>
)

export const CrossCircleIcon = () => (
  <svg {...base} strokeWidth={2}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9 9l6 6M15 9l-6 6" />
  </svg>
)

export const CloseIcon = () => (
  <svg {...base}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

export const GearIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="6.4" />
    <circle cx="12" cy="12" r="2.4" />
    <path
      strokeWidth={2.8}
      strokeLinecap="butt"
      d="M12 2.6v3M12 18.4v3M2.6 12h3M18.4 12h3M5.35 5.35l2.1 2.1M16.55 16.55l2.1 2.1M5.35 18.65l2.1-2.1M16.55 7.45l2.1-2.1"
    />
  </svg>
)

export const SearchIcon = () => (
  <svg {...base}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </svg>
)

export const AlertIcon = () => (
  <svg {...base}>
    <path d="M12 4l9 16H3zM12 10v4.5M12 17.2v.1" />
  </svg>
)

export const ArrowUpIcon = () => (
  <svg {...base}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
)

export const ArrowDownIcon = () => (
  <svg {...base}>
    <path d="M12 5v14M6 13l6 6 6-6" />
  </svg>
)

/** Three lines: what to drag a row by. */
export const GripIcon = () => (
  <svg {...base}>
    <path d="M5 8h14M5 12h14M5 16h14" />
  </svg>
)

/** Two arrows up and down: change the order. */
export const OrderIcon = () => (
  <svg {...base}>
    <path d="M8 19V5M4 9l4-4 4 4M16 5v14M12 15l4 4 4-4" />
  </svg>
)

export const DownloadIcon = () => (
  <svg {...base}>
    <path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M4 20h16" />
  </svg>
)

export const UploadIcon = () => (
  <svg {...base}>
    <path d="M12 15.5V4.5M7.5 9L12 4.5 16.5 9M4 20h16" />
  </svg>
)
