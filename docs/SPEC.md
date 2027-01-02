# Project specification

Moneyverse is a personal money tracker. This file is the source of truth for what is built. It was filled on 2026-11-26 from the [discovery handover](discovery/money-tracker/handover.md); the [brief](discovery/money-tracker/brief.md) records why. IDs (`R-`, `AC-`, `A-`, `D-`, `Q-`, `H-`, `RK-`) are the discovery's and are kept so every line can be traced.

Status words: **confirmed** (by whom, date), **decided** (link), **assumption**, **proposal**.

## Purpose and users

- **Problem (decided, D-1):** the owner tracks every transaction by hand and investment values monthly, but entries, investment values and charts are spread across a tracker and manual bookkeeping, so the effort gives no feedback on where money goes or how net worth develops.
- **Outcome:** logging a transaction takes a few seconds, and every account, including investments, feeds one set of charts and budgets the owner checks regularly.
- **Users:** the owner (P-1), the only user now. Friends (P-2) may join later with their own ledgers (R-20, could). No money is earned.
- **Direction (decided, D-2, D-5):** build the smallest slice of a custom PWA. Trying existing open-source trackers first (H-2) was waived by the owner; A-10 is accepted, unverified.

## Scope

**Current release: MVP (decided, D-3).** Every must-have below is approved.

| ID | Requirement |
| --- | --- |
| R-1 | Log an expense or income with amount, category, account, date, optional what and note, with account and date pre-filled |
| R-2 | Record transfers between own accounts, including paying off a credit card, without counting them as spending |
| R-3 | Edit, delete and immediately undo a transaction |
| R-4 | Manage own categories |
| R-7 | Accounts of type checking, credit card, savings, brokerage, crypto, managed fund, private debt (money lent out, an investment; owner, 2026-12-23, MON-71) and retirement; the type can be changed later (owner, 2026-12-23, MON-69, [ADR 0017](decisions/0017-changing-account-type.md)). An archived account can be deleted with its history; transfers with other accounts stay there (owner, 2026-12-23, MON-67, [ADR 0018](decisions/0018-deleting-an-account.md)). The user can put accounts in their own order: one within each group on Účty, which the lists for choosing an account follow, and one for Přehled (owner, 2026-12-23, MON-72) |
| R-8 | A monthly value per investment account, with its history |
| R-10 | Net worth over time, and its composition by kind of account; archived accounts are left out unless the user includes them (owner, 2026-12-23, MON-68); one line on Overview, charts on Charts (owner, 2026-12-23, MON-78); by kind on Accounts and by account on Charts (owner, 2026-12-25, D-10) |
| R-11 | Balance over time per account |
| R-12 | Spending by category compared between months |
| R-17 | Login required; nobody can sign up without an invite |
| R-18 | Export all data as a file at any time |
| R-23 | Each account holds CZK, EUR or USD; totals, budgets and charts convert to CZK by default and can be shown in EUR or USD, each month at its own rate (owner, 2026-12-22, MON-60, [ADR 0011](decisions/0011-display-currency.md)) |
| R-24 | Installable on a phone home screen; layout for phone and desktop |
| R-25 | English interface, with Czech as a choice in Settings and formats to match (owner, 2026-12-22 and 2026-12-23, MON-61 to MON-63, [ADR 0016](decisions/0016-languages.md)); in English also a choice between `121 060` and `121,060` (owner, 2026-12-25, MON-112) |

**Next release: the redesign (decided by the owner, 2026-12-21, MON-18).** It restyles every screen ([decisions](design/README.md#redesign-owner-2026-12-21-mon-18)) and adds the requirements below. IDs from R-26 on are new here, not the discovery's.

| ID | Requirement |
| --- | --- |
| R-5 | Log entries without a connection, also when the app is opened offline, and send them later (scope: owner, 2026-12-22, MON-14; [ADR 0012](decisions/0012-offline-entry.md)) |
| R-6 | Find transactions by text (name, category or note) and account, with how many were found and their total (owner, 2026-12-22, MON-13) |
| R-9 | Remind in the app when investment values are due, with a frequency per account: monthly, every 3 months, twice a year, yearly or never; counted from the last value entered, no push notifications (owner, 2026-12-22, MON-15). It can be closed until the next month's values are due, on every screen and device at once (owner, 2026-12-23, MON-73) |
| R-13 | Show spending trends per category over 6 and 12 months; charts can also show the whole history ("Vše") |
| R-26 | Each category has an icon from a set: 65 in seven groups, shared with accounts and found by name or a related word (owner, 2026-12-23, MON-70), and a colour, chosen or its icon's; a subcategory can take its main category's (owner, 2026-12-23, MON-74, [ADR 0019](decisions/0019-category-colours.md)) |
| R-27 | Each account has an icon and a colour from a set: the same icons, and 12 colours (owner, 2026-12-23, MON-70) |
| R-28 | Each account shows its change this year, computed on the server |
| R-29 | An account can show a picture instead of its icon: uploaded, or a website's icon fetched once by the server (owner, 2026-12-22, MON-57, [ADR 0013](decisions/0013-account-pictures.md)). Built: both |
| R-32 | A category can sit under a main one, one level deep; an entry can go to either (owner, 2026-12-22, MON-64, [ADR 0014](decisions/0014-subcategories.md)). A main category's total and budget include its subcategories (owner, 2026-12-22, MON-65, [ADR 0015](decisions/0015-subcategory-totals.md)), except subcategories in another budget (MON-97) |
| R-33 | Overview starts with the everyday balance: the accounts chosen as everyday money, less card debt, in the currency totals are shown in (owner, 2026-12-23, MON-78, [ADR 0020](decisions/0020-everyday-balance.md)) |
| R-34 | A switch in Settings hides every amount and percentage behind dots, on this device only, to show the app to someone (owner, 2026-12-28, MON-145, [ADR 0023](decisions/0023-hiding-numbers.md)) |
| R-35 | Settings shows the version in use as a readable number, with its commit and the day it was built, and links to the commit (owner, 2026-12-28, [runbook](runbook.md#versions)) |
| R-36 | A forecast follows the spending of one expense category over 1 to 24 months and compares it with a cost to beat, to test whether another way costs less; it can start again when it ends (owner, 2026-12-26 and 2026-12-29, MON-122, [ADR 0024](decisions/0024-forecasts.md)). Set up, changed and deleted in Plan (MON-126) |
| R-37 | The amount of an entry can be worked out on its keypad with − + × ÷, opened by an icon; only the result is saved (owner, 2027-01-02) |
| R-31 | A month can start on a day the user sets, the 2nd to the 28th or the last day; calendar months are the default (owner, 2026-12-22, MON-32, [ADR 0008](decisions/0008-your-month.md)) |
| R-14 | Monthly budgets in CZK, each with a name, icon, colour and any expense categories, with progress and overspending; a category is in one budget at most; no rollover (owner, 2026-12-22, MON-33, [ADR 0009](decisions/0009-budgets.md); owner, 2026-12-24, MON-97, [ADR 0021](decisions/0021-custom-budgets.md)) |
| R-15 | Recurring payments, income and transfers, every month, 3 months, 6 months or year, or any other number of months or years up to 10 years (owner, 2026-12-24, MON-96), on a calendar in Plán (owner, 2026-12-22, MON-34, [ADR 0010](decisions/0010-recurring-payments.md)) |
| R-16 | A due recurring payment is recorded only when confirmed, in one tap or with another amount or day (same decision), or by itself at a set time of its due day, noon by default, where the user turned that on for the payment (owner, 2027-01-02) |
| R-30 | One month of a recurring payment can be skipped without ending it (owner, 2026-12-21; same decision) |

**After the redesign, in the backlog (proposal, owner orders them):** a month that starts when the salary arrives (left out of R-31), history import (R-19), several users (R-20), self-hosting (R-21). Each is a task in the Vikunja queue (`MON`), the only backlog.

**Out of scope (non-goals):** bank connections (R-22); trading, prices or holdings per security (A-4); public sign-up (C-5); native apps (C-3).

## Important workflows and requirements

### W-4 Log a transaction

The owner opens the app from the home screen, types the amount on a keypad that is ready immediately, taps a category (most used and recent first) and saves; the last used account and today's date are already filled in. What and note are optional. A wrong entry is undone from the confirmation, or edited or deleted later; a missing category is added on the Categories page. The search beside the recent categories finds past descriptions too, which bring their last category (D-9). An icon opens a calculator for an amount that has to be worked out first (R-37).

- [ ] **AC-1** From the home screen, an expense with amount and category is saved in 3 taps after typing the amount, with today's date and the last used account filled in; walkthrough (R-1)
- [x] **AC-2** A credit card payment moves money from checking to the card, changes both balances, and does not appear in spending totals; test (R-2) — Covered by `src/server/money/reports.test.ts` (credit card payment), with the screens since PR #7 (Claude Code, 2026-11-28).
- [ ] **AC-3** Right after saving, Undo removes the entry; later, editing or deleting it updates balances and charts; walkthrough (R-3)
- **AC-4** Dropped by the owner on 2026-12-25 (D-9): a missing category can be created during entry without leaving it (R-4).

### W-5 Monthly snapshot

When the month turns, the app shows that values are due. One screen lists every investment account with last month's value; the owner types the new values and net worth updates. A skipped month carries the last value forward, marked as carried.

- [x] **AC-5** All eight account types can be created, and each appears in net worth with the right sign (debt negative); test (R-7) — Covered by `ledger.test.ts` and `reports.test.ts` (every type, debt negative), with the Účty screen since PR #6.
- [ ] **AC-6** All investment values for a month are entered on one screen; a skipped month carries the last value forward and is marked as carried; walkthrough (R-8)

### W-6 Review

The dashboard shows net worth and its trend and this month's spending; from there the owner drills into composition, balance over time and category comparisons. With little history, charts say how many months they cover.

- [ ] **AC-7** Net worth shows as a graph over a chosen period, from 1 month to all time or between any two days, as one amount or split by account, with exact values on hover or tap; walkthrough against hand-calculated totals (R-10)
- [x] **AC-8** Each account shows its month-end balance over time; test (R-11) — Covered by `reports.test.ts` (month-end balances); shown on each account's page since PR #48 (on Grafy from PR #11 to MON-31).
- [x] **AC-9** Spending per category this month is shown next to the average of the previous months; transfers are excluded; test (R-12) — Covered by `reports.test.ts` (category vs. average, transfers excluded); shown on Přehled and Grafy since PR #11.

### All screens

- [ ] **AC-12** Without logging in, no page or data endpoint returns financial data, and sign-up without an invite fails; test (R-17)
- [x] **AC-13** One action downloads all accounts, transactions, snapshots and budgets in a file that can be imported again; test (R-18) — Covered by `transfer-file.test.ts` (round trip, empty-ledger rule, all or nothing) and `e2e/export-import.spec.ts` (PR #12). Budgets are in the file since R-14 (MON-33), recurring payments since R-15 (MON-34), forecasts since R-36 (MON-123).
- [ ] **AC-14** The app installs to a phone home screen and is usable at 375 px and 1280 px wide; walkthrough (R-24)
- [ ] **AC-15** An expense on a EUR account keeps its EUR amount, counts in CZK totals and budgets at that day's rate, and a CZK to EUR transfer records both amounts; if no rate is available, the last known rate is used and marked; test (R-23)
- [ ] **AC-16** Every screen is in the chosen language: in English with amounts like 1 234.50 Kč and dates like 26 November 2026, in Czech with 1 234,50 Kč and 26. 11. 2026; walkthrough (R-25)

- [x] **AC-10** A budget that is over is shown in a distinct state with the amount over (R-14) — Covered by `budgets.test.ts` and `e2e/budgets.spec.ts` (MON-33).
- [x] **AC-11** A monthly payment appears on every due day in the calendar, and a due one is posted only after one tap, unless the user set that payment to confirm itself (R-15, R-16; owner, 2027-01-02) — Covered by `recurring.test.ts` and `e2e/recurring.spec.ts` (MON-34).
- [x] **AC-17** A forecast can be followed from its first day to its verdict: it says when it is too early to tell, then whether the spending is heading under or over the cost, and at the end whether it paid off; a later change of the cost leaves finished rounds as they were; test (R-36) — Covered by `forecasts.test.ts` and `e2e/forecasts.spec.ts` (MON-124 to MON-126).

## Data and trust boundaries

- **Stored:** the owner's accounts, categories, transactions, monthly investment values, exchange rates and sign-in data (users, passkeys, sessions, hashed invites, rate-limit counters). No bank credentials, ever (RK-1). Personal financial data: every query is scoped to the signed-in user on the server, and an owner id is on every record (A-9).
- **Money:** amounts are integer minor units in the account's own currency; totals, conversions and net worth are computed on the server ([ADR 0003](decisions/0003-money-and-currencies.md)). Saving a transaction is idempotent, so a double tap cannot create two.
- **On the device:** in the browser's IndexedDB, unencrypted and cleared by signing out: new entries the server has not confirmed yet, per user, and the names, currencies and icons quick add needs, with no balances or history ([ADR 0012](decisions/0012-offline-entry.md)). They are sent to `POST /api/entries`, which checks the session and applies every ledger check again.
- **External input:** daily ČNB exchange rates, fetched by a daily Vercel Cron secured with `CRON_SECRET`, parsed and validated on the server ([ADR 0005](decisions/0005-ledger-data-model.md)). Form input is validated on the server. Sign-in: passkeys only, invites single use and hashed, rate limits on the auth API, security headers on every response ([ADR 0004](decisions/0004-invite-only-passkey-sign-in.md)).
- **Public repository:** only invented data in seeds, fixtures, tests and CI output (see `AGENTS.md`).

## Technical approach

| Area | Choice | Status |
| --- | --- | --- |
| Framework | Next.js 16 (App Router, `src/`, TypeScript), Node 26, pnpm | decided, [ADR 0001](decisions/0001-application-stack.md) |
| Database | Turso (libSQL) with Drizzle ORM; a local libSQL file for development and tests | decided, D-4, [ADR 0001](decisions/0001-application-stack.md) |
| Hosting | Vercel Hobby at money.david-krapka.eu (`fra1`), Turso free plan; production deploys only from `main` | in use since 2026-11-27; H-3 partly checked ([assumptions O-04](assumptions.md)) |
| Sign-in | Better Auth with passkeys, invite-only; invites from `pnpm invite:create` | decided, [ADR 0004](decisions/0004-invite-only-passkey-sign-in.md) |
| UI | Own component kit with SCSS Modules; own SVG charts | decided, [ADR 0002](decisions/0002-custom-ui-kit.md) |
| Language | English and Czech: one typed list of texts per language plus `Intl` formatters; no i18n library ([ADR 0016](decisions/0016-languages.md)) | decided by the owner, 2026-12-23; was Czech only |
| PWA | Web manifest and icons, and a small service worker (`public/sw.js`) that shows `/offline` when a page cannot be loaded (R-5) and the moving logo while a slow server is awaited | decided by the owner, 2026-11-26 and 2026-12-22, [ADR 0012](decisions/0012-offline-entry.md) |
| Exchange rates | ČNB JSON API, fetched daily by Vercel Cron, stored per day | decided, [ADR 0005](decisions/0005-ledger-data-model.md) |
| Tests | Vitest, with database tests on a migrated libSQL file each; Playwright with axe from the quick-add flow on | Both in use; Playwright and axe since PR #7 (`pnpm e2e`, CI job `e2e`) |
| Checks | `pnpm verify` locally; the `check` job in CI on every PR | decided, see `AGENTS.md` |

The starter pack revision, profile and recipes are recorded in the Governance section of `AGENTS.md`.

## Known limitations and risks

- **RK-3 (main risk):** entry is too slow to keep logging. H-1 tests it: two weeks of daily use after the quick-add PR, median 6 seconds or less and logging on 12 of 14 days (proposed targets).
- **RK-1, RK-2, RK-5:** financial data on third-party free tiers that can change terms (Turso says it is joining Supabase). Mitigations: login from day one, no open sign-up, full export (R-18), a scheduled backup with a tested restore before real data, and SQLite-compatible storage.
- **RK-4:** scope creep before the core loop works. New items go to the backlog as proposals.
- The repository is public, so backups and exports must never pass through GitHub Actions artifacts.

## Planning and open questions

**Build order (proposal, approved as a plan by the owner 2026-11-26; one PR at a time):**

1. Database, sign-in and first deploy (H-3). Seed data recipe offered with the first migration. AC-12.
2. Design tokens, app shell, theme, logo and manifest, Czech catalogue and formatters, kit part 1, `/dev/kit`. AC-14 layout, AC-16.
3. Money rules in `src/server/`: balances, transfers, net worth, carried snapshots, conversion; ČNB rates. AC-2, AC-5, AC-8, AC-9, AC-15.
4. Accounts and categories. R-4, R-7.
5. Quick add and the transaction list, with Playwright and axe. AC-1, AC-3. H-1 can start after this.
6. Monthly investment values. AC-6.
7. Dashboard and charts. AC-7, R-10 to R-12.
8. Export and re-import; PWA and phone checks. AC-13, AC-14.

**Open questions for the owner (none blocks the start):** Q-9 (what frustrates you about the current tracker), Q-1 (which tracker, can it export), Q-3 (monthly values enough for investments), Q-6 (credit card payoff as a transfer), Q-8 (transactions a month), Q-10 (shared accounts with friends). Working assumptions are in [assumptions.md](assumptions.md).

**Declined or omitted offers (2026-11-26, owner approved the defaults):**

- Legal planning: omitted for now; offer again before friends join (R-20).
- Scalability and cost planning: omitted; volumes are tiny (about 1,500 rows a year, an estimate) and H-3 checks the free tiers.
- Claude PR review: adopted (`@claude review`).

## Design

The [design source of truth](design/README.md) is the redesign's mockups and clickable prototype, with the owner's decisions. The app follows their layout, tokens and components, rebuilt as SCSS Modules; until the redesign tasks land, it keeps its former look.
