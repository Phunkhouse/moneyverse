// usr-full: two years of an invented household, every account type and currency.
import {
  addDays,
  addMonths,
  daysBetween,
  lastDayOf,
  monthOf,
  monthsAfter,
  monthsBefore,
  monthsBetween,
} from '../src/server/money/calendar.ts'
import {
  CALENDAR_MONTH,
  type IconName,
  type Day,
  type Month,
} from '../src/server/money/types.ts'
import {
  expense,
  income,
  numbers,
  transfer,
  uid,
  type SeedBudget,
  type SeedForecast,
  type SeedLedger,
  type SeedRecurring,
  type SeedTransaction,
  type SeedValue,
} from './helpers.ts'
import { inventedRateMilli } from './rates.ts'

const HISTORY_MONTHS = 25

/** An invented exchange's icon, as if it came from its website. */
const COIN_LOGO = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">
  <circle cx="64" cy="64" r="60" fill="#e8913a"/>
  <circle cx="64" cy="64" r="34" fill="none" stroke="#fff" stroke-width="12"/>
</svg>`

/** The logo of an invented broker, from the account icon mockup. */
const BROKER_LOGO =
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 24 24"><rect width="24" height="24" fill="#1f3a5f"/><path d="M5 12h3.5v7H5zM10.25 8h3.5v11h-3.5zM15.5 5H19v14h-3.5z" fill="#fff"/></svg>'

/** Two more invented banks: a rounded app icon, and a wide wordmark without a ground. */
const SAVINGS_LOGO =
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 24 24"><rect width="24" height="24" rx="5.5" fill="#0b7a5b"/><path d="M7 12.5l3.5 3.5L17 9" fill="none" stroke="#fff" stroke-width="2.6"/></svg>'
const TRAVEL_LOGO =
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="80" viewBox="0 8 24 7.5"><path d="M1 15V9l2.5 4L6 9v6M8.5 9h3.5M8.5 15H12M8.5 9v6M8.5 12h3M14 15V9l4 6V9M20.5 9v6H23" fill="none" stroke="#c2372e" stroke-width="1.5"/></svg>'

/** The first day of the full persona's history; the rates start there too. */
export const historyStart = (today: Day): Day =>
  `${addMonths(monthOf(today, CALENDAR_MONTH), -HISTORY_MONTHS)}-01`

const CZK = 100

export function fullLedger(today: Day): SeedLedger {
  const start = historyStart(today)
  const current = monthOf(today, CALENDAR_MONTH)
  const months = monthsBetween(monthOf(start, CALENDAR_MONTH), current)
  const next = numbers(20261221)
  const between = (low: number, high: number) =>
    Math.round((low + next() * (high - low)) * CZK)
  const pick = <T>(options: readonly T[]): T =>
    options[Math.floor(next() * options.length)]

  const transactions: SeedTransaction[] = []
  const add = (tx: SeedTransaction) => {
    if (tx.input.date >= start && tx.input.date <= today) transactions.push(tx)
  }

  months.forEach((month, index) => {
    const on = (day: number) => `${month}-${String(day).padStart(2, '0')}`
    const last = Number(lastDayOf(month, CALENDAR_MONTH).slice(8))
    const calendarMonth = Number(month.slice(5))
    const winter = calendarMonth <= 3 || calendarMonth >= 11

    // The card's month, paid off on the 20th of the next one.
    let card = 0
    const byCard = (tx: SeedTransaction) => {
      card += tx.input.amountMinor
      add(tx)
    }

    add(
      expense(
        `tx-rent:${month}`,
        on(1),
        'acc-checking',
        'cat-housing',
        19_500 * CZK,
        {
          what: 'Nájem',
        },
      ),
    )
    add(
      expense(
        `tx-energy:${month}`,
        on(3),
        'acc-checking',
        'cat-energy',
        winter ? 3_400 * CZK : 1_900 * CZK,
        { what: 'Elektřina a plyn' },
      ),
    )
    byCard(
      expense(
        `tx-streaming:${month}`,
        on(5),
        'acc-card',
        'cat-subscriptions',
        239 * CZK,
        {
          what: 'Filmy online',
        },
      ),
    )
    byCard(
      expense(
        `tx-music:${month}`,
        on(6),
        'acc-card',
        'cat-subscriptions',
        169 * CZK,
        {
          what: 'Hudba',
        },
      ),
    )
    add(
      income(
        `tx-salary:${month}`,
        on(10),
        'acc-checking',
        'cat-salary',
        // A raise after a year.
        (index < 12 ? 52_000 : 55_500) * CZK,
        { what: 'Výplata' },
      ),
    )
    add(
      transfer(
        `tx-to-savings:${month}`,
        on(11),
        'acc-checking',
        'acc-savings',
        12_000 * CZK,
      ),
    )
    add(
      transfer(
        `tx-to-pension:${month}`,
        on(12),
        'acc-checking',
        'acc-pension',
        1_700 * CZK,
      ),
    )
    add(
      transfer(
        `tx-to-brokerage:${month}`,
        on(12),
        'acc-checking',
        'acc-brokerage',
        4_000 * CZK,
        {
          toAmountMinor: Math.round(
            (4_000 * CZK * 1000) / inventedRateMilli('USD', on(12)),
          ),
          what: 'Pravidelná investice',
        },
      ),
    )
    add(
      transfer(
        `tx-to-cash:${month}`,
        on(13),
        'acc-checking',
        'acc-cash',
        700 * CZK,
        { what: 'Výběr z bankomatu' },
      ),
    )
    byCard(
      expense(
        `tx-transport:${month}`,
        on(4),
        'acc-card',
        'cat-transport',
        550 * CZK,
        {
          what: 'Měsíční jízdenka',
        },
      ),
    )
    for (let day = 2; day <= last; day += 3 + Math.floor(next() * 2)) {
      byCard(
        expense(
          `tx-groceries:${on(day)}`,
          on(day),
          'acc-card',
          'cat-groceries',
          between(180, 1_450),
          next() < 0.6
            ? {
                what: pick([
                  'Velký nákup',
                  'Pečivo a mléko',
                  'Ovoce a zelenina',
                  'Trh',
                ]),
              }
            : {},
        ),
      )
    }
    for (let day = 4; day <= last; day += 6 + Math.floor(next() * 3)) {
      const paidFrom = pick(['acc-card', 'acc-cash', 'acc-checking'])
      const save = paidFrom === 'acc-card' ? byCard : add
      save(
        expense(
          `tx-restaurant:${on(day)}`,
          on(day),
          paidFrom,
          'cat-restaurants',
          between(90, 420),
          { what: pick(['Oběd', 'Káva', 'Večeře s přáteli', 'Zmrzlina']) },
        ),
      )
    }
    if (index % 2 === 0) {
      byCard(
        expense(
          `tx-clothes:${month}`,
          on(17),
          'acc-card',
          'cat-clothes',
          between(600, 2_900),
        ),
      )
    }
    if (index % 3 === 1) {
      add(
        expense(
          `tx-health:${month}`,
          on(16),
          'acc-checking',
          'cat-health',
          between(150, 1_200),
          {
            what: pick(['Lékárna', 'Zubař', 'Brýle']),
          },
        ),
      )
      add(
        income(
          `tx-side-job:${month}`,
          on(22),
          'acc-checking',
          'cat-side-job',
          between(3_000, 9_000),
          {
            what: 'Přednáška',
          },
        ),
      )
    }
    if (index % 3 === 2) {
      add(
        income(
          `tx-interest:${month}`,
          on(last),
          'acc-savings',
          'cat-interest',
          between(700, 1_400),
        ),
      )
    }
    byCard(
      expense(
        `tx-fun:${month}`,
        on(19),
        'acc-card',
        'cat-fun',
        between(250, 1_300),
        {
          what: pick(['Kino', 'Koncert', 'Kniha', 'Desková hra']),
        },
      ),
    )
    if (calendarMonth === 12) {
      add(
        expense(
          `tx-gifts:${month}`,
          on(14),
          'acc-checking',
          'cat-gifts',
          between(5_500, 7_500),
          {
            what: 'Vánoční dárky',
          },
        ),
      )
    }
    if (calendarMonth === 7) {
      // A holiday paid in euros from the euro account.
      add(
        transfer(
          `tx-holiday-exchange:${month}`,
          on(2),
          'acc-checking',
          'acc-eur',
          20_000 * CZK,
          {
            toAmountMinor: Math.round(
              (20_000 * CZK * 1000) / inventedRateMilli('EUR', on(2)),
            ),
            what: 'Eura na dovolenou',
          },
        ),
      )
      for (const [day, eur, what] of [
        [8, 420, 'Ubytování'],
        [9, 38.5, 'Večeře u moře'],
        [11, 64, 'Půjčení kol'],
        [13, 52.9, 'Vstupné'],
      ] as const) {
        add(
          expense(
            `tx-holiday:${on(day)}`,
            on(day),
            'acc-eur',
            'cat-travel',
            Math.round(eur * 100),
            {
              what,
            },
          ),
        )
      }
    }
    // The card is paid off the month after, so it always carries about one month of debt.
    const payDay = `${addMonths(month, 1)}-20`
    add(
      transfer(
        `tx-card-payment:${addMonths(month, 1)}`,
        payDay,
        'acc-checking',
        'acc-card',
        card,
        {
          what: 'Splátka karty',
        },
      ),
    )
  })

  // The closed account: used for the first half year, emptied, then archived.
  for (const month of months.slice(0, 6)) {
    add(
      expense(
        `tx-daycare:${month}`,
        `${month}-08`,
        'acc-old',
        'cat-daycare',
        1_200 * CZK,
        { what: 'Školka' },
      ),
    )
  }
  add(
    transfer(
      'tx-close-old-account',
      `${months[6]}-05`,
      'acc-old',
      'acc-checking',
      800 * CZK,
      { what: 'Zrušení účtu' },
    ),
  )
  add(
    income(
      'tx-scholarship',
      `${months[1]}-15`,
      'acc-checking',
      'cat-scholarship',
      6_000 * CZK,
    ),
  )

  add(
    expense(
      'tx-car-fuel',
      `${months[1]}-18`,
      'acc-checking',
      'cat-car-fuel',
      1_340 * CZK,
      { what: 'Tankování' },
    ),
  )

  for (const [id, category, amount, day] of [
    ['tx-kids-shoes', 'cat-kids', 890, `${months.at(-1)}-01`],
    ['tx-kids-clubs', 'cat-kids-clubs', 1_100, `${months.at(-1)}-01`],
    ['tx-kids-clubs-before', 'cat-kids-clubs', 900, `${months.at(-2)}-05`],
  ] as const)
    add(expense(id, day, 'acc-checking', category, amount * CZK))

  // Hand-written examples near today.
  const yesterday = addDays(today, -1)
  add(
    expense(
      'tx-food-main',
      addDays(today, -3),
      'acc-cash',
      'cat-food',
      240 * CZK,
      { what: 'Trh' },
    ),
  )
  add(
    expense(
      'tx-food-other',
      addDays(today, -3),
      'acc-cash',
      'cat-food-other',
      85 * CZK,
    ),
  )
  add(
    expense(
      'tx-transport-other',
      addDays(today, -2),
      'acc-cash',
      'cat-transport-other',
      60 * CZK,
      { what: 'Úschovna kol' },
    ),
  )
  add(
    expense(
      'tx-eur-recent',
      addDays(today, -4),
      'acc-eur',
      'cat-travel',
      2_490,
      { what: 'Jízdenka do Vídně' },
    ),
  )
  // One shop under two categories, written differently: quick add offers the last (MON-113).
  add(
    expense(
      'tx-shop-before',
      addDays(today, -6),
      'acc-cash',
      'cat-household',
      240 * CZK,
      { what: 'Zahradnictví' },
    ),
  )
  add(
    expense(
      'tx-shop-last',
      addDays(today, -3),
      'acc-cash',
      'cat-gifts',
      180 * CZK,
      { what: 'zahradnictví' },
    ),
  )
  add(
    expense(
      'tx-with-note',
      yesterday,
      'acc-checking',
      'cat-household',
      1_249_50,
      {
        what: 'Lampa',
        note: 'Záruka dva roky, účtenka je v šuplíku.',
      },
    ),
  )
  add(
    expense(
      'tx-without-text',
      yesterday,
      'acc-cash',
      'cat-restaurants',
      65 * CZK,
    ),
  )
  add(
    expense('tx-eur-today', today, 'acc-eur', 'cat-fun', 1_190, {
      what: 'E-kniha',
    }),
  )
  // Saved last, so quick add pre-fills the card.
  add(
    expense('tx-today', today, 'acc-card', 'cat-restaurants', 89 * CZK, {
      what: 'Káva s Janou',
    }),
  )

  return {
    accounts: [
      account(
        'acc-checking',
        'Běžný účet',
        'checking',
        'CZK',
        38_000 * CZK,
        start,
      ),
      {
        ...account(
          'acc-cash',
          'Hotovost',
          'checking',
          'CZK',
          2_000 * CZK,
          start,
        ),
        icon: 'heart',
        color: 'rose',
        // Set aside, so it does not count in the everyday balance (ADR 0020).
        everyday: false,
      },
      account(
        'acc-card',
        'Kreditní karta',
        'credit_card',
        'CZK',
        -6_200 * CZK,
        start,
      ),
      // Money for daily life kept on savings, so it counts in the everyday balance (ADR 0020).
      {
        ...account(
          'acc-savings',
          'Spořicí účet',
          'savings',
          'CZK',
          120_000 * CZK,
          start,
        ),
        everyday: true,
        picture: SAVINGS_LOGO,
      },
      {
        ...account(
          'acc-eur',
          'Cestovní účet',
          'checking',
          'EUR',
          450_00,
          start,
        ),
        picture: TRAVEL_LOGO,
      },
      {
        ...account(
          'acc-brokerage',
          'Akciové portfolio',
          'brokerage',
          'USD',
          6_800_00,
          start,
        ),
        picture: BROKER_LOGO,
      },
      {
        ...account('acc-crypto', 'Bitcoin', 'crypto', 'EUR', 1_900_00, start),
        valueReminder: 'yearly',
        color: 'sky',
        picture: COIN_LOGO,
        pictureWebsite: 'mince.example.test',
      },
      account(
        'acc-fund',
        'Podílový fond',
        'managed_fund',
        'CZK',
        85_000 * CZK,
        start,
      ),
      // Its default look, and a value that falls when part of the money comes back (MON-71).
      account(
        'acc-lending',
        'Půjčky firmám',
        'private_debt',
        'CZK',
        60_000 * CZK,
        start,
      ),
      {
        ...account(
          'acc-pension',
          'Penzijní spoření',
          'retirement',
          'CZK',
          140_000 * CZK,
          start,
        ),
        // Its last value is two months old, so the next one is not due yet (R-9).
        valueReminder: 'half_yearly',
        color: 'stone',
      },
      // Opened this month: no earlier months in any chart.
      {
        ...account(
          'acc-new',
          'Rezerva na auto',
          'savings',
          'CZK',
          10_000 * CZK,
          `${current}-01`,
        ),
        icon: 'safe',
        color: 'indigo',
      },
      {
        ...account(
          'acc-old',
          'Starý účet',
          'checking',
          'CZK',
          8_000 * CZK,
          start,
        ),
        icon: 'building',
        color: 'teal',
        archived: true,
      },
      {
        ...account(
          'acc-old-fund',
          'Starý fond',
          'managed_fund',
          'CZK',
          12_000 * CZK,
          start,
        ),
        icon: 'bolt',
        color: 'olive',
        archived: true,
      },
    ],
    categories: [
      // Subcategories (ADR 0014): a main one also used by itself, and one name under two of them.
      cat('cat-food', 'Jídlo', 'cart'),
      // In its main category's colour; its sisters have their own.
      { ...cat('cat-groceries', 'Potraviny', 'cart'), parent: 'cat-food' },
      {
        ...cat('cat-restaurants', 'Restaurace a kavárny', 'cutlery'),
        color: 'ochre',
        parent: 'cat-food',
      },
      { ...cat('cat-food-other', 'Ostatní', 'cart'), parent: 'cat-food' },
      cat('cat-transport', 'Doprava', 'train'),
      {
        ...cat('cat-transport-other', 'Ostatní', 'train'),
        parent: 'cat-transport',
      },
      { ...cat('cat-kids', 'Děti', 'pram'), color: 'teal' },
      { ...cat('cat-kids-clubs', 'Kroužky', 'ticket'), parent: 'cat-kids' },
      // Archived with its main one: "Mytí" was archived before, so restoring brings back "Benzín".
      { ...cat('cat-car', 'Auto', 'car'), archived: true },
      { ...cat('cat-car-fuel', 'Benzín', 'fuel'), parent: 'cat-car' },
      {
        ...cat('cat-car-wash', 'Mytí', 'bag'),
        parent: 'cat-car',
        archived: true,
      },
      cat('cat-housing', 'Bydlení', 'home'),
      cat('cat-energy', 'Energie', 'bolt'),
      cat('cat-household', 'Domácnost', 'bag'),
      cat('cat-subscriptions', 'Předplatné', 'repeat'),
      cat('cat-health', 'Zdraví', 'heart'),
      cat('cat-clothes', 'Oblečení', 'shirt'),
      cat('cat-fun', 'Zábava', 'ticket'),
      cat('cat-gifts', 'Dárky'),
      cat('cat-travel', 'Cestování', 'globe'),
      // Never used: last in quick add's list.
      cat('cat-unused', 'Vzdělávání'),
      { ...cat('cat-daycare', 'Školka'), archived: true },
      { key: 'cat-salary', kind: 'income', name: 'Mzda' },
      { key: 'cat-side-job', kind: 'income', name: 'Vedlejší příjem' },
      { key: 'cat-interest', kind: 'income', name: 'Úroky', icon: 'percent' },
      {
        key: 'cat-scholarship',
        kind: 'income',
        name: 'Stipendium',
        archived: true,
      },
    ],
    transactions,
    values: investmentValues(months, current),
    budgets: budgets(transactions, current),
    forecasts: forecasts(transactions, today),
    recurring: recurring(transactions, today),
  }
}

/**
 * Budgets with room, one raised this month, one ended, one without categories and one only for an
 * archived one. Zábava is always over; the restaurants' is almost spent, so too fast until the last
 * days of a month.
 */
function budgets(
  transactions: SeedTransaction[],
  current: Month,
): SeedBudget[] {
  const spent = transactions.reduce(
    (sum, { input }) =>
      input.kind === 'expense' &&
      input.categoryId === uid('cat-restaurants') &&
      input.date.startsWith(current)
        ? sum + input.amountMinor
        : sum,
    0,
  )
  const from = addMonths(current, -6)
  const budget = (
    key: string,
    name: string,
    look: Pick<SeedBudget, 'icon' | 'color'>,
    categories: string[],
    crowns: number,
    now = crowns,
  ): SeedBudget => ({
    key,
    name,
    ...look,
    categories,
    amounts: [
      { validFrom: from, amountMinor: crowns * CZK },
      ...(now === crowns
        ? []
        : [{ validFrom: current, amountMinor: now * CZK }]),
    ],
  })
  return [
    // The rent, to the last crown.
    budget(
      'bud-housing',
      'Bydlení',
      { icon: 'home', color: 'terra' },
      ['cat-housing'],
      19_500,
    ),
    // A main category without the subcategory that is in the next one.
    budget(
      'bud-food',
      'Jídlo doma',
      { icon: 'cart', color: 'sage' },
      ['cat-food'],
      11_000,
      12_500,
    ),
    budget(
      'bud-going-out',
      'Večery venku',
      { icon: 'cutlery', color: 'plum' },
      ['cat-restaurants'],
      Math.ceil(spent / 0.99 / CZK),
    ),
    // Two categories together.
    budget(
      'bud-bills',
      'Účty a služby',
      { icon: 'bolt', color: 'ochre' },
      ['cat-energy', 'cat-subscriptions'],
      5_500,
    ),
    budget(
      'bud-transport',
      'Doprava',
      { icon: 'train', color: 'slate' },
      ['cat-transport'],
      2_500,
    ),
    budget(
      'bud-health',
      'Zdraví',
      { icon: 'heart', color: 'rose' },
      ['cat-health'],
      1_500,
    ),
    budget(
      'bud-fun',
      'Zábava',
      { icon: 'ticket', color: 'indigo' },
      ['cat-fun'],
      200,
    ),
    // Only the subcategory, so its main category's rest is outside the total.
    budget(
      'bud-clubs',
      'Kroužky',
      { icon: 'dumbbell', color: 'teal' },
      ['cat-kids-clubs'],
      1_200,
    ),
    budget(
      'bud-reserve',
      'Rezerva',
      { icon: 'umbrella', color: 'stone' },
      [],
      500,
    ),
    budget(
      'bud-household',
      'Domácnost',
      { icon: 'bag', color: 'plum' },
      ['cat-household'],
      1_000,
      0,
    ),
    budget(
      'bud-daycare',
      'Školka',
      { icon: 'school', color: 'sky' },
      ['cat-daycare'],
      3_000,
    ),
  ]
}

/**
 * A forecast in each state (R-36). Each cost is set from what the category's spending is heading for,
 * so the state holds on any day.
 */
function forecasts(
  transactions: SeedTransaction[],
  today: Day,
): SeedForecast[] {
  const spent = (categories: string[], from: Day, to: Day) => {
    const ids = categories.map(uid)
    return transactions.reduce(
      (sum, { input }) =>
        input.kind === 'expense' &&
        ids.includes(input.categoryId) &&
        input.date >= from &&
        input.date <= to
          ? sum + input.amountMinor
          : sum,
      0,
    )
  }
  /** To whole tens of crowns. */
  const crowns = (minor: number) => Math.round(minor / 10 / CZK) * 10 * CZK
  /** A year's spending at the pace since `from`. */
  const year = (categories: string[], from: Day) =>
    (spent(categories, from, today) / (daysBetween(from, today) + 1)) * 365
  const begun = monthsBefore(today, 8)
  const once = (
    key: string,
    name: string,
    category: string,
    comparedWith: string,
    startsOn: Day,
    amountMinor: number,
  ): SeedForecast => ({
    key,
    name,
    category,
    comparedWith,
    startsOn,
    months: 12,
    repeats: false,
    costs: [{ validFrom: startsOn, amountMinor }],
  })
  const yearAgo = monthsBefore(today, 14)
  const yearAgoEnd = addDays(monthsAfter(yearAgo, 12), -1)
  const secondRound = monthsAfter(monthsBefore(today, 9), 6)
  return [
    // Follows a main category, so its subcategories count too.
    once(
      'fc-on-track',
      'Jízdenky místo kupónu',
      'cat-transport',
      'Roční kupón',
      begun,
      crowns(year(['cat-transport', 'cat-transport-other'], begun) * 1.6),
    ),
    once(
      'fc-too-close',
      'Obědy venku',
      'cat-restaurants',
      'Obědy v kantýně',
      begun,
      crowns(year(['cat-restaurants'], begun)),
    ),
    once(
      'fc-not-working-out',
      'Každá služba zvlášť',
      'cat-subscriptions',
      'Společný balíček',
      begun,
      crowns(year(['cat-subscriptions'], begun) * 0.8),
    ),
    once(
      'fc-too-early',
      'Knihy z obchodu',
      'cat-fun',
      'Průkaz do knihovny',
      addDays(today, -10),
      3_000 * CZK,
    ),
    once(
      'fc-paid-off',
      'Lékárna bez balíčku',
      'cat-health',
      'Zdravotní balíček',
      yearAgo,
      crowns(spent(['cat-health'], yearAgo, yearAgoEnd) * 1.3),
    ),
    // Over the cost before its end.
    once(
      'fc-not-paid-off',
      'Nové oblečení',
      'cat-clothes',
      'Půjčovna šatů',
      begun,
      crowns(spent(['cat-clothes'], begun, today) * 0.7),
    ),
    // In its second round, whose cost went up; the first keeps its own.
    {
      key: 'fc-second-round',
      name: 'Nákupy bez rozvozu',
      category: 'cat-groceries',
      comparedWith: 'Rozvoz potravin',
      startsOn: monthsBefore(today, 9),
      months: 6,
      repeats: true,
      costs: [
        {
          validFrom: monthsBefore(today, 9),
          amountMinor: crowns(
            spent(
              ['cat-groceries'],
              monthsBefore(today, 9),
              addDays(secondRound, -1),
            ) * 1.2,
          ),
        },
        { validFrom: secondRound, amountMinor: 60_000 * CZK },
      ],
    },
    // Repeated once, then stopped in its second round, which has ended.
    {
      ...once(
        'fc-stopped',
        'Kino bez členství',
        'cat-fun',
        'Členství v kině',
        monthsBefore(today, 14),
        90_000 * CZK,
      ),
      months: 6,
      stoppedOn: monthsBefore(today, 7),
    },
    // Enough finished rounds to fold the oldest, some over the cost.
    {
      ...once(
        'fc-monthly',
        'Káva a obědy za měsíc',
        'cat-restaurants',
        'Vaření doma',
        monthsBefore(today, 8),
        crowns((year(['cat-restaurants'], begun) / 365) * 30.4),
      ),
      months: 1,
      repeats: true,
    },
  ]
}

/**
 * Recurring payments. The regular ones are confirmed by the ledger's own transactions, so this
 * month's stay planned until their day; the rest show each state around today.
 */
function recurring(
  transactions: SeedTransaction[],
  today: Day,
): SeedRecurring[] {
  const current = monthOf(today, CALENDAR_MONTH)
  const start = addMonths(current, -6)
  const from = (month: Month, day: number) =>
    `${month}-${String(day).padStart(2, '0')}`
  const byKey = new Map(transactions.map((tx) => [tx.key, tx]))
  /** Repeats a monthly transaction as it was last recorded. */
  const regular = (key: string, tx: string, what: string): SeedRecurring => {
    const months = monthsBetween(start, current).filter((month) =>
      byKey.has(`${tx}:${month}`),
    )
    const last = byKey.get(`${tx}:${months.at(-1)}`)!.input
    return {
      key,
      entry: { ...last, date: from(start, Number(last.date.slice(8))), what },
      months: Object.fromEntries(months.map((m) => [m, `${tx}:${m}`])),
    }
  }
  const payment = (
    key: string,
    what: string,
    date: Day,
    account: string,
    category: string,
    amountMinor: number,
  ): SeedRecurring => ({
    key,
    entry: expense(key, date, account, category, amountMinor, { what }).input,
  })
  return [
    regular('rec-rent', 'tx-rent', 'Nájem'),
    regular('rec-energy', 'tx-energy', 'Elektřina a plyn'),
    regular('rec-streaming', 'tx-streaming', 'Filmy online'),
    regular('rec-salary', 'tx-salary', 'Výplata'),
    regular('rec-to-savings', 'tx-to-savings', 'Převod na spoření'),
    regular('rec-to-brokerage', 'tx-to-brokerage', 'Pravidelná investice'),
    // Due today and a few days late, and one skipped last month.
    payment(
      'rec-phone',
      'Telefon',
      addDays(today, -3),
      'acc-card',
      'cat-household',
      499 * CZK,
    ),
    payment(
      'rec-hosting',
      'Webhosting',
      today,
      'acc-eur',
      'cat-subscriptions',
      5_50,
    ),
    {
      ...payment(
        'rec-gym',
        'Posilovna',
        from(addMonths(current, -1), Math.min(28, Number(today.slice(8)))),
        'acc-card',
        'cat-health',
        990 * CZK,
      ),
      months: { [addMonths(current, -1)]: null },
    },
    {
      ...payment(
        'rec-insurance',
        'Pojištění domácnosti',
        addDays(today, 5),
        'acc-checking',
        'cat-housing',
        1_350 * CZK,
      ),
      everyMonths: 3,
    },
    // On the same day as the one above, so the lists show its date once.
    payment(
      'rec-pet-insurance',
      'Pojištění psa',
      addDays(today, 5),
      'acc-checking',
      'cat-household',
      320 * CZK,
    ),
    {
      ...payment(
        'rec-domain',
        'Doména',
        addDays(today, 40),
        'acc-checking',
        'cat-subscriptions',
        299 * CZK,
      ),
      everyMonths: 12,
    },
    {
      ...payment(
        'rec-water',
        'Vodné a stočné',
        addDays(today, 12),
        'acc-checking',
        'cat-housing',
        780 * CZK,
      ),
      everyMonths: 2,
    },
    // Skipped last time, so the next one is past the end of the calendar.
    {
      ...payment(
        'rec-antivirus',
        'Antivir',
        from(addMonths(current, -2), 15),
        'acc-checking',
        'cat-subscriptions',
        1_190 * CZK,
      ),
      everyMonths: 24,
      months: { [addMonths(current, -2)]: null },
    },
    // Confirmed by themselves: today at noon, and in two days at another time.
    {
      ...payment(
        'rec-cloud',
        'Úložiště fotek',
        today,
        'acc-card',
        'cat-subscriptions',
        79 * CZK,
      ),
      automatic: { at: '12:00', from: today },
    },
    {
      ...payment(
        'rec-tv',
        'Televizní poplatek',
        addDays(today, 2),
        'acc-checking',
        'cat-household',
        150 * CZK,
      ),
      automatic: { at: '18:00', from: today },
    },
    // On the 31st, so on the last day of a shorter month.
    payment(
      'rec-month-end',
      'Příspěvek na školu',
      `${Number(today.slice(0, 4)) + 1}-01-31`,
      'acc-checking',
      'cat-gifts',
      500 * CZK,
    ),
    // Waits, but its category is archived.
    payment(
      'rec-daycare',
      'Školka',
      addDays(today, -2),
      'acc-checking',
      'cat-daycare',
      1_200 * CZK,
    ),
    {
      ...payment(
        'rec-magazine',
        'Časopis',
        from(start, 8),
        'acc-card',
        'cat-subscriptions',
        119 * CZK,
      ),
      ended: true,
    },
  ]
}

/**
 * Values for every month but one skipped (carried forward). Last month lacks the fund and the
 * pension, which is not due yet, so the reminder shows one; this month has only the portfolio.
 */
function investmentValues(months: Month[], current: Month): SeedValue[] {
  const skipped = addMonths(current, -7)
  const previous = addMonths(current, -1)
  const grow = (start: number, perMonth: number, swing: number, i: number) =>
    Math.round(start + perMonth * i + swing * Math.sin(i / 1.7))
  const values: SeedValue[] = []
  months.forEach((month, i) => {
    if (month === skipped) return
    values.push({
      account: 'acc-brokerage',
      month,
      valueMinor: grow(6_800_00, 230_00, 420_00, i),
    })
    if (month === current) return
    values.push({
      account: 'acc-crypto',
      month,
      valueMinor: grow(1_900_00, 45_00, 610_00, i),
    })
    values.push({
      account: 'acc-lending',
      month,
      valueMinor: 60_000_00 + 350_00 * i - (i >= 8 ? 15_000_00 : 0),
    })
    if (month === previous) return
    values.push({
      account: 'acc-fund',
      month,
      valueMinor: grow(85_000_00, 650_00, 2_100_00, i),
    })
    values.push({
      account: 'acc-pension',
      month,
      valueMinor: grow(140_000_00, 2_050_00, 900_00, i),
    })
  })
  return values
}

function account(
  key: string,
  name: string,
  type: SeedLedger['accounts'][number]['type'],
  currency: SeedLedger['accounts'][number]['currency'],
  openingBalanceMinor: number,
  openedOn: Day,
) {
  return { key, name, type, currency, openingBalanceMinor, openedOn }
}

const cat = (key: string, name: string, icon?: IconName) => ({
  key,
  kind: 'expense' as const,
  name,
  icon,
})
