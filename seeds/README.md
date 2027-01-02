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

With `pnpm dev` running, sign in at <http://localhost:3000/sign-in/demo>, also linked from the sign-in page. Open it again to switch person. The page answers 404 in production builds.

| Persona | Id | Shows |
| --- | --- | --- |
| Klára Ukázková | `usr-full` | A household with 25 months of history, all account types and currencies. |
| Nový Uživatel | `usr-new` | Empty states and first steps; an empty ledger to import an export into. |
| Jana Čerstvá | `usr-no-entries` | One account opened today, no transactions or categories. |
| Petr Začátečník | `usr-first-days` | One account opened five days ago, averages without history, totals in euros, Czech chosen. |
| Dana Dlužná | `usr-in-debt` | Negative net worth, no values reminder, a month that starts on payday, the 9th. |
| Okrajové Případy | `usr-edge` | Long names and texts, very small and large amounts, future dates, totals in dollars, English chosen, a comma between thousands. |

## Inventory

The test checks that every enum value appears; this table lists shapes no enum expresses. `present` records are checked by the test too. Records named with a month or day (`tx-rent:2026-12`) are generated for every month.

| Scenario | Record | How to see it | Status |
| --- | --- | --- | --- |
| Credit card in debt, paid off by a transfer every month | `acc-card` | Klára → Accounts → Kreditní karta | present |
| Account in euros, with purchases in euros | `acc-eur`, `tx-eur-recent` | Klára → Accounts → Cestovní účet | present |
| Entry today at the last known rate (no list yet) | `tx-eur-today` | Klára → Transactions | present |
| Days with a total in crowns and euros together, in euros only, and with a transfer only | `tx-eur-today`, `tx-eur-recent`, `edge-tx-usd-to-eur` | Klára and Okrajové → Transactions | present |
| Investment in dollars, topped up by transfers from crowns | `acc-brokerage` | Klára → Accounts → Akciové portfolio | present |
| Values due: last month entered for three accounts, missing for two, of which one is due | `acc-fund`, `acc-pension` | Klára → Overview, the reminder | present |
| A month without any values, carried forward | `acc-crypto` | Klára → Accounts → Bitcoin, seven months ago | present |
| Change this year (R-28): growth, a fall to nothing, none for a debt | `acc-checking`, `debt-acc-crypto`, `acc-card` | Klára and Dana → Accounts | present |
| A month skipped long ago (carried value) beside two still open | `acc-fund` | Klára → Accounts → Podílový fond | present |
| Money lent out (MON-71), counted as an investment, with a part repaid | `acc-lending` | Klára → Accounts → Půjčky firmám | present |
| An account whose type changed between the two kinds (MON-69): spending on what is now an investment, and unused values on what is now savings | `edge-acc-was-current`, `edge-tx-was-current`, `edge-acc-was-fund` | Okrajové → Accounts, the pencil | present |
| Account opened this month; its opening balance is no gain in net worth's percentage (MON-115) | `acc-new` | Klára → Accounts → Rezerva na auto; Overview, net worth | present |
| Archived account with history | `acc-old`, `tx-close-old-account` | Klára → Accounts → Archived | present |
| Archived investment account | `acc-old-fund` | Klára → Accounts → Archived; not in Investment values | present |
| Archived accounts with money left, out of net worth until the switch is on (MON-68) | `acc-old-fund` | Klára → Charts, and Accounts → Archived | present |
| Archived accounts counted in net worth, one with a debt | `edge-acc-archived-debt` | Okrajové → Charts and Accounts | present |
| An entry on an archived EUR account, which can still be corrected (MON-133) | `edge-acc-archived-eur`, `edge-tx-archived-eur` | Okrajové → Transactions, five days ago | present |
| A deleted account (MON-67): a transfer with it stays, without its name, and can only be deleted | `edge-acc-deleted`, `edge-tx-deleted-account` | Okrajové → Transactions, four days ago | present |
| Archived categories with entries | `cat-daycare`, `cat-scholarship`, `tx-scholarship` | Klára → Categories → Archived | present |
| Subcategories (R-32): a main category also used by itself, and one name under two main ones | `cat-food`, `cat-food-other`, `cat-transport-other`, `tx-food-main`, `tx-food-other`, `tx-transport-other` | Klára → Categories; Transactions, two and three days ago; + → More… | present |
| An archived main category with one subcategory archived earlier | `cat-car`, `cat-car-fuel`, `cat-car-wash`, `tx-car-fuel` | Klára → Categories → Archived | present |
| Category never used | `cat-unused` | Klára → + → Search categories → All categories | present |
| Search (R-6): "káva" by name, "kava" also the category "Restaurace a kavárny", "účtenka" by note, "transfer" for transfers, in several currencies | `tx-with-note`, `tx-eur-recent` and the regular entries | Klára → Transactions, search | present |
| More entries than Transactions (MON-142) or an account's page (MON-144) shows at first, so older ones come with "Show older"; and a short list without it | the regular entries; `edge-tx-large` | Klára → Transactions, or Accounts → the most used account, the end of the list; Okrajové → Transactions | present |
| Entry with a note, and one without any text | `tx-with-note`, `tx-without-text` | Klára → Transactions, yesterday | present |
| The account quick add pre-fills | `tx-today` | Klára → +, the card is chosen | present |
| A past description last saved under another category, and one whose category is archived (MON-113) | `tx-shop-before`, `tx-shop-last`; `cat-daycare` | Klára → + → search "zahr" (comes with Dárky) and "škol" (only the description) | present |
| The first account without any transactions, one of four first steps done | `fresh-acc-checking` | Jana → Overview | present |
| Net worth by account (MON-119): two years with every kind of account, a debt and an account added in the last 3 months; an account below zero and above it by turns; one large account over small ones, with archived ones counted; less than a week; opened today, without a graph | `acc-card`, `acc-pension`; `debt-acc-checking`; `edge-acc-large`; `first-acc-checking`; `fresh-acc-checking` | Klára; Dana; Okrajové; Petr; Jana → Charts → Accounts | present |
| Debts and hardly anything owned | `debt-acc-checking` | Dana → Charts | present |
| Only a few days of data | `first-acc-checking` | Petr → Charts | present |
| Overview lists the most used accounts (MON-76): a small one beside a card with a larger debt, while larger investments are left out | `acc-cash`, `acc-card`, `acc-fund`, `acc-crypto` | Klára → Overview, Accounts | present |
| Accounts in the user's own order (MON-72), another one on Overview across the groups; Klára has none | `edge-acc-usd`, `edge-acc-large`, `edge-acc-long-name` | Okrajové → Accounts and Overview | present |
| The everyday balance (ADR 0020): savings that count, a current account that does not, a card's debt and an account in euros | `acc-savings`, `acc-cash`, `acc-card`, `acc-eur` | Klára → Overview | present |
| The everyday balance in billions and with a long name; and below zero | `edge-acc-large`, `edge-acc-long-name`; `debt-acc-checking` | Okrajové and Dana → Overview | present |
| The balance by day (MON-110): 14 days with a change today; starting inside the 14 days; opened today; a drop larger than the rest | `acc-cash`, `acc-card`; `first-acc-checking`; `fresh-acc-checking`; `edge-acc-large` | Klára; Petr; Jana; Okrajové → Overview | present |
| The groups on Accounts by day (MON-114): a payday and transfers to savings in the last 30 days; starting inside them; opened today; investments and a pension by month | `acc-cash`, `acc-savings`, `acc-fund`, `acc-pension`; `first-acc-checking`; `fresh-acc-checking` | Klára; Petr; Jana → Accounts | present |
| Net worth by week on Overview (MON-114): a year of it; paydays below zero; less than a week, without a line | `acc-cash`, `acc-pension`; `debt-acc-checking`; `first-acc-checking` | Klára; Dana; Petr → Overview | present |
| Overdrawn current account | `debt-acc-checking` | Dana → Accounts | present |
| Investment worth nothing (a stored zero) | `debt-acc-crypto` | Dana → Accounts → Kryptopeněženka | present |
| Account name of 80 characters | `edge-acc-long-name` | Okrajové → Accounts | present |
| Billions, and one haléř | `edge-acc-large`, `edge-tx-large`, `edge-tx-smallest` | Okrajové → Overview, Transactions | present |
| Account opening next month | `edge-acc-future` | Okrajové → Accounts | present |
| Entry dated in the future | `edge-tx-future` | Okrajové → Transactions | present |
| Transfer between two foreign currencies | `edge-tx-usd-to-eur` | Okrajové → Transactions | present |
| Investment never given a value | `edge-acc-never-valued` | Okrajové → Accounts | present |
| The same name for an expense and an income category | `edge-cat-same-name`, `edge-cat-same-name-income` | Okrajové → Categories | present |
| Text without spaces and a long note | `edge-tx-long-text` | Okrajové → Transactions | present |
| No exchange rate at all | none | `pnpm db:reset --no-rates`, then Klára → Overview; Transactions, today says "no rate" | by command |
| Invite waiting to be accepted | none | `pnpm invite:create --email invited@example.test --name Pozvaná` | by command |
| Category icons (R-26), chosen ones and the defaults `tag` and `cash`; every icon is at `/dev/kit` | `cat-groceries` to `cat-interest`; defaults: `cat-gifts`, `cat-salary` | Klára → Categories | present |
| Every account colour (R-27) | `acc-cash`, `acc-crypto`, `acc-pension`, `acc-new`, `acc-old`, `acc-old-fund`; the rest by default | Klára → Accounts | present |
| A chosen account icon (R-27); the others have their type's | `acc-cash`, `acc-new`, `acc-old`, `acc-old-fund` | Klára → Accounts | present |
| An account's own picture (R-29), which others can use again | `acc-brokerage` | Klára → Accounts, Overview, Investment values; the form of any other account | present |
| Kinds of logo in the round badge: filled, on white, a rounded app icon, a wide wordmark | `acc-brokerage`, `acc-crypto`, `acc-savings`, `acc-eur` | Klára → Accounts; the last two also on Overview's tiles | present |
| A picture from a website (R-29); the form opens on "Website" | `acc-crypto` | Klára → Accounts → Bitcoin → pencil | present |
| A month that starts on a set day (R-31) | `debt-acc-checking` | Dana → Overview, the month's days under spending, and Settings → Your month | present |
| Czech chosen, so the page switches after signing in, and English chosen (R-25) | `first-acc-checking`, `edge-acc-large` | Petr and Okrajové → any screen; amounts and dates | present |
| A comma between thousands in English, and a space chosen again (MON-112) | `edge-acc-large`, `debt-acc-checking` | Okrajové and Dana → any screen, amount fields, and Settings → Language | present |
| Totals shown in euros and in dollars (R-23) | `first-acc-checking`, `edge-acc-large` | Petr and Okrajové → Overview, Charts, and Settings → Currency for totals | present |
| Value reminders (R-9): monthly and due, every 3 months and overdue, twice a year and once a year not due yet, never | `acc-fund`, `edge-acc-never-valued`, `acc-pension`, `acc-crypto`, `debt-acc-crypto` | Klára, Okrajové and Dana → Accounts, the account and Investment values | present |
| Values reminder closed until the next month's values are due (MON-73): the value stays missing, without a card | `edge-acc-never-valued` | Okrajové → Overview, Accounts and the account | present |
| Category colours (ADR 0019): a chosen one with a subcategory that takes it, a subcategory in its main category's, and one with its own | `cat-kids`, `cat-kids-clubs`; `cat-groceries`; `cat-restaurants` | Klára → Categories, Plan, Overview, Charts | present |
| Budgets (R-14): over, too fast (until the last days of a month), with room, raised this month, ended | `bud-fun`, `bud-going-out`, `bud-bills`, `bud-food`, `bud-household` | Klára → Plan, Overview | present |
| The whole budget overspent, in a month that starts on the 9th | `debt-bud-living` | Dana → Overview, Plan | present |
| The whole budget's chart (MON-101): below an even pace for about three weeks of a month, then above it; over; nothing spent, with an amount of eight digits; no budget | `bud-*`; `debt-bud-living`; `edge-bud-untouched` with `edge-cat-nothing`; none | Klára, Dana, Okrajové and Petr → Plan; every situation at `/dev/kit` | present |
| Overview's spending in blocks (MON-106): more than four budgets, one of them over inside "Other"; one block, over; nothing spent; no budget | `bud-*`; `debt-bud-living`; `edge-bud-untouched`; none | Klára, Dana, Okrajové and Petr → Overview; two to four blocks, small beside large, and long names at `/dev/kit` | present |
| What a budget covers (ADR 0021): a main category without a subcategory that is in another budget, two categories together, a subcategory only, no category, only an archived one (not shown) | `bud-food`, `bud-going-out`; `bud-bills`; `bud-clubs` with `cat-kids`, `tx-kids-shoes`, `tx-kids-clubs`, `tx-kids-clubs-before`; `bud-reserve`; `bud-daycare` | Klára → Plan, Overview, Charts | present |
| Forecasts (R-36), in Plan: on track, too close to call, not working out, too early to tell, paid off, spending over the cost before the end | `fc-on-track`, `fc-too-close`, `fc-not-working-out`, `fc-too-early`, `fc-paid-off`, `fc-not-paid-off` | Klára | present |
| A forecast in its second round, whose cost changed; the longest texts and largest cost with nothing spent | `fc-second-round`; `edge-fc-longest` with `edge-cat-nothing` | Klára; Okrajové | present |
| Forecasts' past rounds: one stopped in its second round, and a monthly one with enough rounds to fold the oldest | `fc-stopped`, `fc-monthly` | Klára | present |
| Categories without any budget | `first-cat-transport` | Petr → Plan | present |
| Recurring payments (R-15, R-16): confirmed every month, a few days late, due today in euros, every three months, once a year | `rec-rent`, `rec-phone`, `rec-hosting`, `rec-insurance`, `rec-domain` | Klára → Plan → Calendar, Overview | present |
| Two payments on one day, whose lists show the date once (MON-103) | `rec-insurance`, `rec-pet-insurance` | Klára → Plan → Calendar | present |
| Custom cadences (MON-96): every 2 months, and every 2 years with the next one past the calendar's end | `rec-water`, `rec-antivirus` | Klára → Plan → Calendar | present |
| Recurring income and transfers, one into dollars; what arrives every month in Accounts | `rec-salary`, `rec-to-savings`, `rec-to-brokerage` | Klára → Plan → Calendar, Accounts | present |
| A month skipped (R-30), a payment that ended, and one on the 31st | `rec-gym`, `rec-magazine`, `rec-month-end` | Klára → Plan → Calendar, last month and next February | present |
| Confirmed automatically (ADR 0010): today at noon, recorded once the app is opened after it, and in two days at 18:00 | `rec-cloud`, `rec-tv` | Klára → Plan → Calendar, Overview | present |
| A payment that waits with an archived category | `rec-daycare` | Klára → Plan → Calendar | present |
| A recurring payment with a name of 80 characters | `edge-rec-long-name` | Okrajové → Plan → Calendar | present |
| Signed-in devices and passkeys (MON-136): this device, a phone, an unknown one; a passkey with a name and one without | `ses-phone`, `ses-unknown`, `pk-named`, `pk-unnamed` | Klára → Settings, Devices and passkeys | present |
| Signed in on one device only, without a passkey | none | the others → Settings, Devices and passkeys | present |
