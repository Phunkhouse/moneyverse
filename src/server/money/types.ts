// Money vocabulary (ADR 0003, ADR 0005). src/ui/format.ts keeps its own copy of the currency list
// so client bundles stay free of server code; src/ui/format.test.ts checks they match.

export const CURRENCIES = ['CZK', 'EUR', 'USD'] as const
export type Currency = (typeof CURRENCIES)[number]
export const BASE_CURRENCY: Currency = 'CZK'

export const ACCOUNT_TYPES = [
  'checking',
  'credit_card',
  'savings',
  'brokerage',
  'crypto',
  'managed_fund',
  // Money lent out, directly or through a fund (MON-71): owned, never owed.
  'private_debt',
  'retirement',
] as const
export type AccountType = (typeof ACCOUNT_TYPES)[number]

/**
 * The day a user's month starts on (R-31, ADR 0008): 1 is the calendar month, 2 to 28 a set day,
 * and LAST_DAY the last day of every month.
 */
export type MonthStart = number
export const CALENDAR_MONTH: MonthStart = 1
export const LAST_DAY: MonthStart = 31

/**
 * The days the app accepts. Net worth is computed for every month since the first one, so a mistyped
 * year, such as 1026, would slow the main screens down (MON-134).
 */
export const EARLIEST_DAY = '1970-01-01'
export const LATEST_DAY = '2099-12-31'

/** The groups Účty shows and net worth is split into (owner, MON-18), in the order listed. */
export const ACCOUNT_GROUPS = [
  'everyday',
  'savings',
  'investments',
  'retirement',
] as const
export type AccountGroup = (typeof ACCOUNT_GROUPS)[number]

export const ACCOUNT_GROUP: Record<AccountType, AccountGroup> = {
  checking: 'everyday',
  credit_card: 'everyday',
  savings: 'savings',
  brokerage: 'investments',
  crypto: 'investments',
  managed_fund: 'investments',
  private_debt: 'investments',
  retirement: 'retirement',
}

/**
 * Accounts whose balance is the monthly value the owner enters (R-8), not the sum of
 * transactions. Transfers to and from them are recorded but do not move their balance
 * (assumption O-14).
 */
export const VALUE_TRACKED: ReadonlySet<AccountType> = new Set([
  'brokerage',
  'crypto',
  'managed_fund',
  'private_debt',
  'retirement',
])

// ---- The everyday balance (ADR 0020) ----

/** What counts until its owner chooses: current accounts and credit cards (owner, 2026-12-23). */
export const everydayByType = (type: AccountType) =>
  ACCOUNT_GROUP[type] === 'everyday'

/** Investments and pensions never count: their balance is a value, not money to spend. */
export const canBeEveryday = (type: AccountType) => !VALUE_TRACKED.has(type)

export const isEveryday = (account: {
  type: AccountType
  everyday: boolean | null
}) =>
  canBeEveryday(account.type) &&
  (account.everyday ?? everydayByType(account.type))

/** What is stored for a choice: nothing when it is the type's own, so it follows a changed type. */
export const ownEveryday = (type: AccountType, chosen: boolean | null) =>
  chosen === everydayByType(type) ? null : chosen

export type TransactionKind = 'expense' | 'income' | 'transfer'
export type CategoryKind = 'expense' | 'income'

/**
 * The icons an account or a category can have (R-26, R-27), in the order and groups the forms show;
 * src/ui/kit/SpotIcon.tsx draws them and src/ui/messages/ names them. Names are stored and exported:
 * add new ones freely, never rename or remove one.
 */
export const ICON_GROUPS = {
  money: [
    'wallet',
    'card',
    'cash',
    'coin',
    'euro',
    'piggy',
    'trend',
    'pie',
    'bank',
    'safe',
    'gold',
    'percent',
    'receipt',
    'contract',
    'lend',
    'repeat',
  ],
  food: ['cart', 'cutlery', 'cup', 'glass', 'bag', 'shirt', 'box', 'gift'],
  home: [
    'home',
    'key',
    'building',
    'sofa',
    'wrench',
    'bolt',
    'drop',
    'flame',
    'plant',
    'paw',
  ],
  travel: ['car', 'fuel', 'train', 'bus', 'bike', 'plane', 'suitcase', 'globe'],
  health: [
    'heart',
    'medical',
    'pill',
    'scissors',
    'dumbbell',
    'people',
    'pram',
    'umbrella',
    'shield',
  ],
  work: [
    'briefcase',
    'school',
    'book',
    'laptop',
    'phone',
    'cloud',
    'gamepad',
    'ticket',
    'music',
    'camera',
  ],
  other: ['tag', 'star', 'flag', 'dots'],
} as const
export type IconGroup = keyof typeof ICON_GROUPS
export type IconName = (typeof ICON_GROUPS)[IconGroup][number]
export const ICONS = Object.values(ICON_GROUPS).flat() as [
  IconName,
  ...IconName[],
]

/** A category's name where it stands alone: a subcategory's comes after its main one (ADR 0014). */
export const fullCategoryName = (name: string, mainName?: string | null) =>
  mainName ? `${mainName} · ${name}` : name

/** A category's icon until its owner chooses one. */
export const DEFAULT_CATEGORY_ICON: Record<CategoryKind, IconName> = {
  expense: 'tag',
  income: 'cash',
}

/** The colours an account or a category can have (R-26, R-27): names of the tokens in globals.scss. */
export const COLORS = [
  'terra',
  'sage',
  'ochre',
  'plum',
  'slate',
  'clay',
  'stone',
  'teal',
  'olive',
  'rose',
  'sky',
  'indigo',
] as const
export type ColorName = (typeof COLORS)[number]

/** Each icon's own colour: a main category's until its owner chooses one. */
export const ICON_COLORS: Record<IconName, ColorName> = {
  wallet: 'ochre',
  card: 'terra',
  cash: 'slate',
  coin: 'ochre',
  euro: 'plum',
  piggy: 'sage',
  trend: 'slate',
  pie: 'sage',
  bank: 'slate',
  safe: 'indigo',
  gold: 'ochre',
  percent: 'teal',
  receipt: 'clay',
  contract: 'clay',
  lend: 'clay',
  repeat: 'plum',
  cart: 'sage',
  cutlery: 'ochre',
  cup: 'ochre',
  glass: 'rose',
  bag: 'plum',
  shirt: 'indigo',
  box: 'clay',
  gift: 'rose',
  home: 'terra',
  key: 'ochre',
  building: 'slate',
  sofa: 'teal',
  wrench: 'stone',
  bolt: 'ochre',
  drop: 'sky',
  flame: 'terra',
  plant: 'olive',
  paw: 'clay',
  car: 'slate',
  fuel: 'olive',
  train: 'slate',
  bus: 'teal',
  bike: 'sage',
  plane: 'sky',
  suitcase: 'terra',
  globe: 'sage',
  heart: 'terra',
  medical: 'teal',
  pill: 'rose',
  scissors: 'plum',
  dumbbell: 'indigo',
  people: 'sky',
  pram: 'rose',
  umbrella: 'plum',
  shield: 'slate',
  briefcase: 'clay',
  school: 'indigo',
  book: 'teal',
  laptop: 'slate',
  phone: 'sky',
  cloud: 'sky',
  gamepad: 'indigo',
  ticket: 'plum',
  music: 'rose',
  camera: 'stone',
  tag: 'sage',
  star: 'ochre',
  flag: 'terra',
  dots: 'stone',
}

/**
 * The colour a category shows in (ADR 0019): its own, or without one its main category's, or for a
 * main category its icon's.
 */
export const categoryColor = (
  of: { icon: IconName; color: ColorName | null },
  main?: { icon: IconName; color: ColorName | null } | null,
): ColorName => {
  const from = of.color === null && main ? main : of
  return from.color ?? ICON_COLORS[from.icon] ?? ICON_COLORS.tag
}

/** How often an investment asks for its value (R-9), counted from the last one entered. */
export const VALUE_REMINDERS = [
  'monthly',
  'quarterly',
  'half_yearly',
  'yearly',
  'never',
] as const
export type ValueReminder = (typeof VALUE_REMINDERS)[number]

export type AccountLook = { icon: IconName; color: ColorName }

const DEFAULT_LOOK: Record<AccountType, AccountLook> = {
  checking: { icon: 'wallet', color: 'ochre' },
  credit_card: { icon: 'card', color: 'terra' },
  savings: { icon: 'piggy', color: 'sage' },
  brokerage: { icon: 'trend', color: 'slate' },
  crypto: { icon: 'coin', color: 'ochre' },
  managed_fund: { icon: 'pie', color: 'sage' },
  private_debt: { icon: 'contract', color: 'clay' },
  retirement: { icon: 'umbrella', color: 'plum' },
}

/** An account's look until its owner chooses one; everyday money in euros has the euro sign. */
export function defaultAccountLook(
  type: AccountType,
  currency: string,
): AccountLook {
  return type === 'checking' && currency === 'EUR'
    ? { icon: 'euro', color: 'plum' }
    : DEFAULT_LOOK[type]
}

/** A calendar day, `YYYY-MM-DD`. */
export type Day = string
/** A calendar month, `YYYY-MM`. */
export type Month = string

export class MoneyError extends Error {
  readonly code: 'INVALID' | 'NOT_FOUND' | 'CONFLICT'
  constructor(code: MoneyError['code'], message: string) {
    super(message)
    this.name = 'MoneyError'
    this.code = code
  }
}
