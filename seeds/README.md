# Seed data

What the development seed shows. Everything is invented; keep it that way (public repository). Rules: [AGENTS.md](../AGENTS.md), "Seed data".

## Commands

| Command | Does |
| --- | --- |
| `pnpm dev` | Rebuilds the local database when the migrations or the seed changed (or it is missing), then starts the app. Otherwise it keeps your local changes. |
| `pnpm db:reset` | Rebuilds it now, with dates relative to today. Restart `pnpm dev` afterwards. |
| `pnpm db:reset --no-rates` | The same without exchange rates, to see the "missing rate" notes. |

The database being replaced is kept: as `.data/dev.previous.db` (the last one only), or as `.data/dev.before-seed-<time>.db` if it did not come from the seed. The commands refuse anything but a file directly in `.data/`; with another `DATABASE_URL`, `pnpm dev` stops before starting the server.

`pnpm dev` notices changes in `drizzle/*.sql` and `seeds/*.ts` only. After changing code the seed uses, such as `src/server/money/` or `scripts/db-reset.ts`, run `pnpm db:reset`.

There is no reference layer (the app needs no rows to run), no staging and no volume layer. The end-to-end tests build their own data in `e2e/global-setup.ts`.

## Personas

With `pnpm dev` running, sign in at <http://localhost:3000/prihlaseni/ukazka>, also linked from the sign-in page. Open it again to switch person. The page answers 404 in production builds.

| Persona | Id | Shows |
| --- | --- | --- |
| Klára Ukázková | `usr-full` | A household with 25 months of history, all account types and currencies. |
| Nový Uživatel | `usr-new` | Empty states and first steps; an empty ledger to import an export into. |
| Jana Čerstvá | `usr-no-entries` | One account opened today, no transactions or categories. |
| Petr Začátečník | `usr-first-days` | One account opened five days ago, averages without history, totals in euros, Czech chosen. |
| Dana Dlužná | `usr-in-debt` | Negative net worth, no values reminder, a month that starts on payday, the 9th. |
| Okrajové Případy | `usr-edge` | Long names and texts, very small and large amounts, future dates, totals in dollars, English chosen (its texts come with MON-62). |

## Inventory

The test checks that every enum value appears; this table lists shapes no enum expresses. `present` records are checked by the test too. Records named with a month or day (`tx-rent:2026-12`) are generated for every month.

| Scenario | Record | How to see it | Status |
| --- | --- | --- | --- |
| Credit card in debt, paid off by a transfer every month | `acc-card` | Klára → Účty → Kreditní karta | present |
| Account in euros, with purchases in euros | `acc-eur`, `tx-eur-recent` | Klára → Účty → Cestovní účet | present |
| Entry today at the last known rate (no list yet) | `tx-eur-today` | Klára → Transakce | present |
| Days with a total in crowns and euros together, in euros only, and with a transfer only | `tx-eur-today`, `tx-eur-recent`, `edge-tx-usd-to-eur` | Klára and Okrajové → Transakce | present |
| Investment in dollars, topped up by transfers from crowns | `acc-brokerage` | Klára → Účty → Akciové portfolio | present |
| Values due: last month entered for two accounts, missing for two, of which one is due | `acc-fund`, `acc-pension` | Klára → Přehled, the reminder | present |
| A month without any values, carried forward | `acc-crypto` | Klára → Účty → Bitcoin, seven months ago | present |
| Change this year (R-28): growth, a fall to nothing, none for a debt | `acc-checking`, `debt-acc-crypto`, `acc-card` | Klára and Dana → Účty | present |
| A month skipped long ago (carried value) beside two still open | `acc-fund` | Klára → Účty → Podílový fond | present |
| Account opened this month | `acc-new` | Klára → Účty → Rezerva na auto | present |
| Archived account with history | `acc-old`, `tx-close-old-account` | Klára → Účty → Archivované | present |
| Archived investment account | `acc-old-fund` | Klára → Účty → Archivované; not in Hodnoty investic | present |
| Archived categories with entries | `cat-daycare`, `cat-scholarship`, `tx-scholarship` | Klára → Kategorie → Archivované | present |
| Subcategories (R-32): a main category also used by itself, and one name under two main ones | `cat-food`, `cat-food-other`, `cat-transport-other`, `tx-food-main`, `tx-food-other`, `tx-transport-other` | Klára → Kategorie; Transakce, two and three days ago; + → Další… | present |
| An archived main category with one subcategory archived earlier | `cat-car`, `cat-car-fuel`, `cat-car-wash`, `tx-car-fuel` | Klára → Kategorie → Archivované | present |
| Category never used | `cat-unused` | Klára → + → Další… | present |
| Search (R-6): "káva" by name, "kava" also the category "Restaurace a kavárny", "účtenka" by note, "převod" for transfers, in several currencies | `tx-with-note`, `tx-eur-recent` and the regular entries | Klára → Transakce, search | present |
| Entry with a note, and one without any text | `tx-with-note`, `tx-without-text` | Klára → Transakce, yesterday | present |
| The account quick add pre-fills | `tx-today` | Klára → +, the card is chosen | present |
| The first account without any transactions, one of four first steps done | `fresh-acc-checking` | Jana → Přehled | present |
| Net worth in all four groups with a debt, and more than a year for "Vše" (R-13) | `acc-card`, `acc-pension` | Klára → Grafy | present |
| Debts and hardly anything owned | `debt-acc-checking` | Dana → Grafy | present |
| Only a few days of data | `first-acc-checking` | Petr → Grafy | present |
| Overdrawn current account | `debt-acc-checking` | Dana → Účty | present |
| Investment worth nothing (a stored zero) | `debt-acc-crypto` | Dana → Účty → Kryptopeněženka | present |
| Account name of 80 characters | `edge-acc-long-name` | Okrajové → Účty | present |
| Billions, and one haléř | `edge-acc-large`, `edge-tx-large`, `edge-tx-smallest` | Okrajové → Přehled, Transakce | present |
| Account opening next month | `edge-acc-future` | Okrajové → Účty | present |
| Entry dated in the future | `edge-tx-future` | Okrajové → Transakce | present |
| Transfer between two foreign currencies | `edge-tx-usd-to-eur` | Okrajové → Transakce | present |
| Investment never given a value | `edge-acc-never-valued` | Okrajové → Účty | present |
| The same name for an expense and an income category | `edge-cat-same-name`, `edge-cat-same-name-income` | Okrajové → Kategorie | present |
| Text without spaces and a long note | `edge-tx-long-text` | Okrajové → Transakce | present |
| No exchange rate at all | none | `pnpm db:reset --no-rates`, then Klára → Přehled; Transakce, today says "chybí kurz" | by command |
| Invite waiting to be accepted | none | `pnpm invite:create --email invited@example.test --name Pozvaná` | by command |
| Every category icon (R-26), chosen ones and the defaults `tag` and `cash` | `cat-groceries` to `cat-interest`; defaults: `cat-gifts`, `cat-salary` | Klára → Kategorie | present |
| A chosen account icon and colour (R-27); the others have their type's | `acc-cash`, `acc-new`, `acc-old`, `acc-old-fund` | Klára → Účty | present |
| An account's own picture (R-29), which others can use again | `acc-brokerage` | Klára → Účty, Přehled, Hodnoty investic; the form of any other account | present |
| A picture from a website (R-29); the form opens on "Z webu" | `acc-crypto` | Klára → Účty → Bitcoin → pencil | present |
| A month that starts on a set day (R-31) | `debt-acc-checking` | Dana → Přehled, the month's days under Výdaje, and Nastavení → Váš měsíc | present |
| English chosen, so the page switches after signing in, and Czech chosen (R-25) | `edge-acc-large`, `first-acc-checking` | Okrajové and Petr → any screen; amounts and dates | present |
| Totals shown in euros and in dollars (R-23) | `first-acc-checking`, `edge-acc-large` | Petr and Okrajové → Přehled, Grafy, and Nastavení → Měna součtů | present |
| Value reminders (R-9): monthly and due, every 3 months and overdue, twice a year and once a year not due yet, never | `acc-fund`, `edge-acc-never-valued`, `acc-pension`, `acc-crypto`, `debt-acc-crypto` | Klára, Okrajové and Dana → Účty, the account and Hodnoty investic | present |
| Budgets (R-14): over, too fast (until the last days of a month), with room, raised this month, ended | `cat-fun`, `cat-restaurants`, `cat-energy`, `cat-groceries`, `cat-household` | Klára → Plán, Přehled | present |
| The whole budget overspent, in a month that starts on the 9th | `debt-cat-living` | Dana → Přehled, Plán | present |
| Limits inside a main category's budget, and a budget on a subcategory only (ADR 0015) | `cat-food`, `cat-groceries`, `cat-restaurants`; `cat-kids`, `cat-kids-clubs`, `tx-kids-shoes`, `tx-kids-clubs`, `tx-kids-clubs-before` | Klára → Plán, Přehled, Grafy | present |
| Categories without any budget | `first-cat-transport` | Petr → Plán | present |
| Recurring payments (R-15, R-16): confirmed every month, a few days late, due today in euros, every three months, once a year | `rec-rent`, `rec-phone`, `rec-hosting`, `rec-insurance`, `rec-domain` | Klára → Plán → Kalendář, Přehled | present |
| Recurring income and transfers, one into dollars; what arrives every month in Účty | `rec-salary`, `rec-to-savings`, `rec-to-brokerage` | Klára → Plán → Kalendář, Účty | present |
| A month skipped (R-30), a payment that ended, and one on the 31st | `rec-gym`, `rec-magazine`, `rec-month-end` | Klára → Plán → Kalendář, last month and next February | present |
| A payment that waits with an archived category | `rec-daycare` | Klára → Plán → Kalendář | present |
| A recurring payment with a name of 80 characters | `edge-rec-long-name` | Okrajové → Plán → Kalendář | present |
