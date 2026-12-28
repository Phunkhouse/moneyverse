# Status

Rewritten, not appended, at every handoff and whenever the state changes materially. Under one page; history lives in Git.

Updated: 2026-12-28 by Claude Code

## Goal

The MVP in [SPEC.md](SPEC.md) (D-3) is built. Next work comes from the Vikunja queue (project Moneyverse, `MON`), the only backlog, in the order the owner sets. The kit is on Subfloor ([ADR 0007](decisions/0007-subfloor-ui-foundation.md), MON-40 to MON-51); its audit findings are fixed (MON-52 to MON-54), and the redesign is next, decided in MON-18.

## State

- **The MVP build order is complete:** PRs #1 to #13 are merged, the last being backups.
- Deployed at https://money.david-krapka.eu. The owner has started entering real data (accounts, no transactions yet), so the risk trigger "has real users" applies.
- **Restore drill, 2026-11-28 (owner):** a `pnpm db:backup` file restored into Turso with every row through `turso db shell` (PR #14).
- **Daily cloud backups run on their own** ([ADR 0006](decisions/0006-cloud-backups.md), PRs #15 to #17): the owner's Raspberry Pi runs a systemd timer at 02:30 UTC, fetches Turso's dump with a read-only token, encrypts it with the owner's public key and uploads it to R2 (`moneyverse-backups`, deleted after 30 days). The first file (2026-12-19) passed `pnpm backup:decrypt` and its restore check; the first scheduled run (2026-12-20 03:30 CET) stored its file (owner, MON-38). **"Backups with a tested restore" is met and automatic.** No alert on a failed night yet (MON-37).
- **Process:** the Vikunja queue is the only backlog, Done policy `verified` (MON-2, PR #18); the owner's Vikunja notifications work (MON-3, PR #19).
- **Subfloor:** accepted (MON-4, PR #20). Base setup merged (MON-39, PR #21): `0.30.1` installed, its `base.css` loaded, the global reset in a layer before Subfloor's, no component replaced.
- **Sheet on Subfloor** (MON-40, PR #22, owner checked on a phone): a bottom sheet below 760 px, a centred dialog from it; swipe down to close on touch screens. Subfloor's colours come from ours in `globals.scss`. Focus rings hide after a tap or click and show after a key; text fields and selects keep theirs. Playwright's `iphone` project (WebKit) runs the sheet flows with its own invented user.
- **Select on Subfloor** (MON-41, PR #23, owner checked on a phone): kept in the TextField's look until MON-43; its open list is Subfloor's where the browser can style it (current Chrome and Safari, on an iPhone too), with Moneyverse's accent. `e2e/accounts.spec.ts` checks the account type.
- **Segmented on Subfloor** (MON-42, PR #24, owner checked on a phone): choices 44 px tall; the chosen one's gradient 15% deeper for 4.5:1.
- **TextField on Subfloor** (MON-43, PR #25, owner checked on a phone): a new kit `DateField` (its Czech words are in the list of texts) takes the account form's day; the field look lives once in `src/ui/kit/_field.scss` for TextField, DateField and Select; field text is 16 px. Amounts as `NumberField` is MON-50; quick add's date picker goes with its chips (MON-48).
- **Toast on Subfloor** (MON-44, PR #26, owner checked on a phone): Subfloor's `Snackbar`, styled in `globals.scss`; Undo says "Vráceno zpět" in the same snackbar.
- **Button on Subfloor** (MON-45, PR #27, owner checked on a phone): `Button`, `IconButton` and a new kit `ButtonLink` wrap Subfloor's; primary buttons are solid brand violet (owner, 2026-12-20); every button is 44 px tall. The theme toggle keeps its old look until MON-49; the final audit is MON-51.
- **Banner and EmptyState on Subfloor** (MON-46, PR #28, owner checked on a phone): tones use Subfloor's words; a new kit `Note` takes the "nothing yet" lines and the charts' footnotes.
- **Tag on Subfloor** (MON-47, PRs #29 and #30, owner checked on a phone): the kit's `Pill` is now `Tag`; the net worth card's change badge is a `Tag` with a dark tint (5.4:1 on the light gradient).
- **Chips on Subfloor** (MON-48, PR #31, owner checked on a phone): a choice among chips is the kit's `ChoiceChips`, Subfloor's `RadioGroup` with `look="chips"`; "Další…" and "+ Nová" are the kit's own `ActionChip`; quick add's date picker is the kit `DateField`, and save waits while it is cleared.
- **Theme on Subfloor** (MON-49, PR #32, owner checked on a phone): the top bar's button is Subfloor's `ThemeMenu` (Podle systému, Světlý, Tmavý); Přehled's Vzhled row is a `Segmented` on `setThemeChoice`; the layout runs its `themeScript`; the key stays `mv-theme`. No theme storage or early script of our own is left, and AGENTS.md's list of old UI is gone.
- **Amounts on Subfloor** (MON-50, PR #33, owner checked on a phone): the kit's `AmountField` (Subfloor's `NumberField`, Czech form, two decimals) for the opening balance, month values and a transfer's arrived amount; the server's `parseAmount` still parses and checks every amount, with tests for what the field sends.
- **Finishing audit** (MON-51, PR #34): recorded in [ADR 0007](decisions/0007-subfloor-ui-foundation.md), with the raw controls that stay and why. Its three rule breaks are Backlog tasks MON-52 (`Note`), MON-53 (`Disclosure`) and MON-54 (`Skeleton`).
- **Notes on Subfloor** (MON-52, PR #35, owner checked on a phone): hints, quick add's same-account warning (an alert with Subfloor's mark) and "nothing yet" lines are the kit's `Note`.
- **Archived sections on Subfloor** (MON-53, PR #36, owner checked on a phone): archived accounts and categories fold in the kit's `Disclosure`; `e2e/archived.spec.ts` opens both.
- **Skeletons on Subfloor** (MON-54, PR #37, owner confirmed the look): Účty, an account's page, Kategorie and Transakce load behind the kit's `Skeleton`. Grafy's loading words are noted on MON-31.
- **Redesign decided** (MON-18, PR #38): the owner's 11 redesign decisions of 2026-12-21, in [the design README](design/README.md#redesign-owner-2026-12-21-mon-18) and the SPEC's new "Next release" scope.
- **Seed data** (PR #39): the starter pack's `seed-data` recipe. `pnpm dev` and `pnpm db:reset` build a local database with six invented people ([seeds/README.md](../seeds/README.md)); `/sign-in/demo` signs in as them on localhost only. The MVP profile matches the pack at `1c3b787`.
- **Two bugs found with the seed** (PR #40): no false "missing ČNB rate" note for an account opening in a later month (MON-55), and no sign on transfers in the lists of all accounts (MON-56).
- **Design in the repository** (MON-19, PR #41): the redesign's 18 mockups and prototype are in `docs/design`, and its README describes the new look. The former design is in Git at `46dcde7`.
- **Redesign's colours, type, kit and charts** (MON-20, PR #42, owner checked on a phone): light and dark, DM Sans, no gradients, glass or shadows.
- **New logo** (MON-21, PR #43, owner checked the icon on a phone): "mv" in the app, icons and favicon, and cream launch colours.
- **New navigation** (MON-22, PR #44): a bar of icons on phones, a header at the top from 760 px, content up to 1120 px wide, and Přehled's phone top bar.
- **Spot icons** (MON-23, PR #45): in category, transaction and account rows, with an icon for each category (R-26), kept in the export. Production has its migration `0003_category_icon` (owner, 2026-12-21).
- **Přehled's layout** (MON-24, PR #46, owner checked on a phone): the net worth range, an accounts preview, first steps until there is both an account and an investment, and loading shapes. Recent transactions are gone from it.
- **Účty's layout** (MON-25, PR #47, owner checked on a phone): a ring of the four groups, a card with a 12-month trend per group, and each account's change this year (R-28); money added or taken out counts (owner).
- **An account's page** (MON-26, PR #48, owner checked on a phone): its change this year, a 12-month chart, a reminder for a missing value and the monthly values; editing and archiving are behind the pencil in its top bar.
- **Account icons and colours** (MON-27, PR #49): chosen in the account's form (R-27), kept in the export. Production has its migration `0004_account_look` (owner, 2026-12-21).
- **Transakce's layout** (MON-28, PR #50, owner checked on a phone): signed day totals, a filter by account, and on a computer a table and the month in numbers. Search is R-6's own task.
- **Quick add** (MON-29, PR #51): category icons in its chips and the amount over an ochre spot; the keypad stays under the amount for entry speed (owner).
- **Investment values sheet** (MON-30, PR #52): a row per account, the day the values are for, and progress.
- **Grafy's layout** (MON-31, PR #53, owner checked on a phone): 6 months, 12 months or everything, net worth in Účty's four groups, spending per category (R-13); income and spending are totals for the range (owner).
- **Your month** (MON-32, PR #54): a month can start on a set day (R-31, [ADR 0008](decisions/0008-your-month.md)), set in Nastavení. Production has its migration `0005_user_setting` (owner, 2026-12-22).
- **Budgets** (MON-33, PR #55): a monthly limit per category (R-14, AC-10, [ADR 0009](decisions/0009-budgets.md)) on Plán, with a gauge and a first step on Přehled. Production has its migration `0006_budget` (owner, 2026-12-22).
- **Recurring payments** (MON-34, PR #56; R-15, R-16, R-30, AC-11, [ADR 0010](decisions/0010-recurring-payments.md)), confirmed by a tap in Plán's calendar or on Přehled. Production has its migration `0007_recurring` (owner, 2026-12-22).
- **Nastavení** (MON-35, PR #57, owner checked on a phone): opened by a gear in every screen's top bar, with the theme, Váš měsíc, Kategorie, Data and sign-out. The top bar's theme button is gone.
- **Totals in EUR or USD** (MON-60, PR #58, owner checked on a phone): totals, budgets and charts (R-23, [ADR 0011](decisions/0011-display-currency.md)), chosen in Nastavení. Production has its migration `0008_display_currency` (owner, 2026-12-22).
- **Dependency alerts** (MON-58, PR #59): all closed on GitHub on 2026-12-22.
- **Screens without a design** (MON-36, PR #60, owner checked on a phone): sign-in, invite, Kategorie, Data, error and missing pages. Every screen has the new look.
- **Search** (MON-13, PR #61): Transakce finds entries by name, category and note, with their count and total (R-6).
- **Value reminders** (MON-15, PR #62, production migrated): each investment says how often it asks for its value (R-9).
- **Offline entry** (MON-14, PRs #63 and #64, owner checked on a phone; R-5, [ADR 0012](decisions/0012-offline-entry.md)): entries wait on the device until they are sent, and the app opens without a connection (`/offline`, `public/sw.js`).
- **Account pictures from the device** (MON-57, PR #65, owner checked on a phone; R-29, [ADR 0013](decisions/0013-account-pictures.md)), kept in the export. Production has its migration `0010_account_picture` (owner, 2026-12-22).
- **Account pictures from a website** (MON-57, PR #66): the icon is fetched once by the server within ADR 0013's limits (`src/server/web/`).
- **Subcategories** (MON-64, PR #67): one level deep (R-32, [ADR 0014](decisions/0014-subcategories.md)), on Kategorie, in quick add and recurring payments, kept in the export. Production has its migration `0011_subcategories` (owner, 2026-12-22).
- **Subcategories in totals** (MON-65, PR #68, owner checked on a phone): main categories add their subcategories up in totals, averages, trends and budgets ([ADR 0015](decisions/0015-subcategory-totals.md)).
- **Ready for two languages** (MON-61, PR #69; R-25, [ADR 0016](decisions/0016-languages.md)). Production has its migration `0012_language` (owner, 2026-12-23).
- **English texts and the choice of language** (MON-62, PR #70, owner approved the wording and checked on a phone): Settings → Language.
- **English is the default** (MON-63, PR #71, owner checked on a phone): for everyone who has not chosen Czech; signed out, a device set to Czech or Slovak still gets Czech.
- **Room for the keyboard** (MON-75, PR #72, owner checked on a phone): a phone's keyboard no longer covers the field being typed in; Subfloor's dialog does it since `0.34.0`.
- **English addresses** (MON-66, PR #73, owner checked the installed app on a phone): the same in both languages; the old Czech ones redirect (`next.config.ts`).
- **Přehled's accounts** (MON-76, PR #74, owner checked on a phone): the most used in the last 90 days first, then the largest.
- **Closing the values reminder** (MON-73, PR #75, migrated, owner checked on a phone): until the next month's values are due.
- **Private debt** (MON-71, PR #76): an account type for money lent out, among investments.
- **Changing an account's type** (MON-69, PR #77, owner checked on a phone): in its form ([ADR 0017](decisions/0017-changing-account-type.md)).
- **Archived accounts out of net worth** (MON-68, PR #78, owner checked on a phone): and its charts, with a switch to include them. The same PR runs the browser tests in four parts at the same time (MON-86, done).
- **Signing out with unsent entries** (MON-88, PR #79): "Sign out" waits until the page can react, and asks first when the device's storage cannot be read.
- **Deleting an archived account** (MON-67, PR #80, owner checked on a phone): with its history ([ADR 0018](decisions/0018-deleting-an-account.md)). Production has its migration `0015_delete_account` (owner, 2026-12-23).
- **Accounts in the user's own order** (MON-72, PR #81, owner checked on a phone): one on Účty and one on Přehled, by dragging or arrows. Production has its migration `0016_account_order` (owner, 2026-12-23).
- **Subfloor `0.34.0`** (MON-90, PR #82, owner checked on a phone), without our own keyboard code.
- **More icons and colours** (MON-70, PR #83, owner checked on a phone): 64 icons for accounts and categories, 12 colours, a search for icons, and Save always in view in their forms. A bus joined them on 2026-12-27 (65).
- **Category colours** (MON-74, PR #84, owner checked on a phone): a colour for each category, or its main category's ([ADR 0019](decisions/0019-category-colours.md)). Production has its migration `0017_category_color` (owner, 2026-12-23).
- **Offline worker** (MON-77, PR #85, deployed): a new version takes over only once the app is closed, so it cannot hold back pages ([ADR 0012](decisions/0012-offline-entry.md)).
- **Whole-pixel text lines** (MON-91, PR #86, deployed): on every screen and sheet ([ADR 0007](decisions/0007-subfloor-ui-foundation.md)).
- **Subfloor `1.0.0`** (PR #87, deployed), without our own code that opened a sheet at the top.
- **Everyday balance** (MON-78, PR #88, merged): it leads Overview, with a tile per account and net worth in one line ([ADR 0020](decisions/0020-everyday-balance.md)). Migration `0018_everyday_accounts` ran in production, and the owner checked it on the phone (2026-12-23).
- **Account badges** (MON-85, PR #90, merged): an account's picture is a round badge over the account's coloured spot, instead of a white tile. No migration.
- **Navigation of icons** (MON-87, PR #91, merged, owner checked on a phone): icons only, with Transactions in it: a floating dock on phones, a pill in the header from 760 px. No migration.
- **Custom repeats** (MON-96, PR #95, merged, owner checked on a phone): a payment can repeat every X months or years ([ADR 0010](decisions/0010-recurring-payments.md)). Production has its migration `0019_custom_repeat` (owner, 2026-12-24).
- **Custom budgets** (MON-97, PR #96, merged, owner checked on a phone): budgets with their own name, icon, colour and any categories ([ADR 0021](decisions/0021-custom-budgets.md)). Production has its migration `0020_custom_budgets` (owner, 2026-12-24). MON-104 dropped the old table.
- **Account icons in pickers** (MON-100, PR #97, merged): accounts show their icon or picture where one is chosen, in the transaction form and in Transactions' filter, which now stands in line with the search. No migration.
- **Monthly budget as a chart** (MON-101, PR #98, merged, owner checked on a phone): the money left runs down to the month's end, on Plan and, once over, on Overview. No migration.
- **Category search** (MON-102, PR #100, merged, deployed): quick add's category is chosen in a search, with recent ones first, instead of chips. The owner's try on the iPhone is open. No migration.
- **Spending as blocks** (MON-106, PR #101, merged, deployed, owner checked on a phone): Overview's budget card shows the month's spending as blocks, one per budget and as large as its spending, instead of the arc. No migration.
- **Settings as a list** (MON-108, PR #104, merged, deployed, owner checked on a phone): Settings is a list with details. From 760 px the chosen setting opens beside the list, on a phone as its own page; Categories and Data are inside it at their old addresses. A new start of the month is saved at once, with Undo. No migration.
- **Plan always shows the view its address names** (MON-143, PR #139, merged), also when it is left at once after choosing Budgets or Calendar; the view is no longer kept a second time in the page. `e2e/navigation.spec.ts`. No migration.
- **Transactions opens with the newest entries** (MON-142, PR #138, merged, deployed), at least 100 in whole days, and "Show older" adds 100 at a time. The search, the filter by account, the counts and the sums cover every entry; the server finds them (`findTransactionsAction`). With five years of invented entries the entry sheet opens there in 0.2 s instead of 5.4 s, at a phone's simulated speed. `e2e/long-list.spec.ts`. No migration.
- **Each list is read once per page** (MON-141, PR #137, merged, deployed). Every part of a page shares one query for entries, accounts, categories, monthly values, rates and the session check (React's `cache()` in `src/app/_lib/`), only within one render. Overview sends 17 queries instead of 45. No migration.
- **GitHub Actions named by full commit, and pnpm 12.30.1** (MON-139, PR #136, merged, deployed), with monthly Dependabot updates for the actions; `pnpm audit` is clean, and the pinned Claude review works. No migration.
- **A passkey counts only when the device checked who holds it** (MON-138, PR #135, merged, [ADR 0004](decisions/0004-invite-only-passkey-sign-in.md)), at registration and sign-in; `e2e/devices.spec.ts`. No migration. Every device in use asked (owner, 2026-12-27).
- **Settings signs out other devices and removes passkeys** (MON-136, PR #134, merged, [ADR 0004](decisions/0004-invite-only-passkey-sign-in.md)), never the last passkey; the runbook has the owner's steps for a lost device. `src/server/auth/devices.test.ts`, `e2e/devices.spec.ts` with a virtual passkey. No migration.
- **An import keeps the order of entries within a day, and ten years of data fit** (MON-135, PR #133, merged). The export file is smaller, the import takes up to 4.4 MB (Vercel's limit is 4.5 MB) and says so before sending, and it writes 1,000 rows a statement. Simulated with 30 ms a statement, ten years take 2.6 s of Turso's 5 s, before 7.2 s; not measured on Turso. No migration.
- **Impossible years are refused and missed exchange rates are fetched** (MON-134, PR #132, merged). The server and every date field take days from 1970 to 2099. The daily run asks ČNB for the latest seven days without a rate, not only those after the newest one, so a long outage fills itself in. `e2e/impossible-dates.spec.ts`. No migration.
- **Old entries of archived accounts and categories can be corrected** (MON-133, PR #131, merged), in their own currency; the edit sheet offers an entry what it already uses and nothing else archived. `e2e/correct-archived.spec.ts`. No migration.
- **Undo brings back an entry of an archived account or category** (MON-132, PR #130, merged), after a deletion and after an edit; a new entry there is still refused. An offline edit made after Undo is no longer lost. `e2e/undo-archived.spec.ts`. No migration.
- **An app left open past midnight saves on the new day** (MON-131, PR #129, merged). Quick add and a new recurring payment take the day from the device as they open, and a screen loaded on an earlier day loads anew when the app is looked at again. `e2e/after-midnight.spec.ts`. No migration.
- **The server log holds no values from queries** (MON-137, PR #128, merged). Drizzle's error for a failed query no longer carries them (`patches/`, tests in `src/server/db/client.test.ts`), and a page's background render no longer logs a false sign-in error. An upgrade of `drizzle-orm` needs the patch made again. No migration.
- **Audits of 2026-12-26** (correctness, security, performance, at `740003d`): the findings are in the queue, MON-131 to MON-142, and no report is kept in the repository.
- **A strict Content-Security-Policy** (MON-11, PR #127, merged, [ADR 0022](decisions/0022-content-security-policy.md)). A page runs only scripts with the nonce made for its request, so whole pages are no longer prepared at build time. No migration.
- **A clear stop when the Turso CLI is logged out** (MON-130, PR #125, merged, deployed), in the backup, the production migration and the restore drill. The app does not change, and there is no migration. The browser tests now wait until quick add's category search stands still before they tap in it (`openCategorySearch`).
- **The old budget table is gone** (MON-104, PR #124, merged, deployed). Production has its migration `0022_drop_budget` (owner, 2026-12-26).
- **One pattern for card heads** (MON-129, PR #123, merged, deployed, owner checked on a phone). Where a card leads to a page, its title is the link; the corner has only actions, as soft pills. Overview, Accounts, Plan, Charts and an account's page; `e2e/card-heads.spec.ts` holds the pattern. No migration.
- **One accessibility check for the browser tests** (MON-95, PR #122, merged). `expectAccessible` in `e2e/axe.ts` waits for fades to end and then runs axe; ESLint refuses axe in a spec. The app is unchanged.
- **A press on Sign out is not lost** (MON-92, PR #121, merged, deployed). The notice about waiting entries moved the page when it appeared, sometimes under the finger; now it waits until the press is over, on every screen (`useSteady` in `_quickadd/press.ts`). No migration.
- **Charts on narrow phones** (MON-117, PR #120, merged, deployed). A tooltip stays inside its chart, and the budget chart's dates give way to "Today" by the room there is, not by a share of the width. `e2e/narrow-charts.spec.ts` checks both in Chromium and WebKit. No migration.
- **Subfloor 1.0.1** (PR #119, merged, deployed), which replaces our fix for verification codes in amount fields, and steady **offline tests on WebKit** (MON-116). Their browser kept its storage in memory, which WebKit empties about ten seconds after the app's last window closes; now it is on disk, as on an iPhone (`e2e/on-disk.ts`). The app was not affected. No migration.
- **Net worth's percentage** (MON-115, PR #118, merged, deployed): it leaves out what accounts added this month opened with, a debt too, as Charts already does. The number format test no longer fails on a reload (MON-128). No migration.
- **No verification codes in amount fields** (MON-109, PR #117, merged, deployed): the kit takes off the `pattern` that made Safari take number fields for code fields. The owner's try on the iPhone is open; Subfloor 1.0.1 has the fix (SUB-133). No migration.
- **Loading shapes** (MON-98, PR #116, merged, deployed): every loading shape is rounded by one rule in the kit and follows its screen's present layout; Plan's Budgets and Calendar each have their own ([design](design/README.md)). No migration.
- **Late parts of a page** (MON-107, PR #114, merged, deployed): a part that arrives after quick add's data is taken over as the server drew it, so "Add payment" in Plan no longer can stay disabled and lists are not drawn twice. No migration.
- **Field heights** (MON-127, PR #113, merged): date fields, and amounts beside them, are 44 px high like the other fields. No migration.
- **New accounts in forms** (MON-105, PR #112, merged, deployed): a new account can be chosen in quick add and in a recurring payment at once, without a reload; quick add also forgets a deleted account's descriptions at once. No migration.
- **Text size in fields** (MON-121, PR #111, merged, deployed): fields draw their text at the kit's 15 px, and the transaction form's date at the chips' 13 px, while their font size stays 16 px so iOS does not zoom in (`--sf-field-font-aspect` in `globals.scss`). No migration.
- **Same height for "What"** (MON-120, PR #110, merged, deployed): it is as high as the fields around it, empty or filled in. No migration.
- **Net worth graph** (MON-119, PR #109, merged, deployed, works on the owner's phone, 2026-12-26): net worth on Charts is a smooth graph with its own periods and a view of every account ([design](design/README.md)); AC-7 changed (D-10). No migration.
- **Same text weight when chosen** (MON-118, PR #108, merged, deployed): choosing something no longer makes its text bold, so nothing moves; the open setting and a list's chosen option have a thin ring instead. No migration.
- **Past descriptions in quick add's search** (MON-113, PR #107, merged, deployed, works on the owner's phone, 2026-12-25): each brings the category it was last saved with; creating a category there is gone and AC-4 is dropped (D-9). The device also keeps past descriptions for offline entry ([ADR 0012](decisions/0012-offline-entry.md)). MON-102 and MON-94 are closed too.
- **A comma or a space between thousands** (MON-112, PR #106, merged, deployed, migration `0021_number_format` run and the phone checked by the owner, 2026-12-25): Settings → Language, for English ([ADR 0016](decisions/0016-languages.md)).
- **A space between thousands in English** (MON-111, PR #105, merged, deployed, owner looked at it): `1 234.50 Kč`, as Czech does, in amount fields and quick add too ([ADR 0016](decisions/0016-languages.md)). `1,234.50` can still be typed. No migration.
- **Accounts by day, net worth by week** (MON-114, PR #103, merged, deployed, owner checked on a phone): on Accounts, Everyday and Savings are drawn by day for the last 30 days; every group's line shows its start and the change since. Overview's net worth line has a point per week. No migration.
- **Balance by day** (MON-110, PR #102, merged, deployed, owner looked at it): Overview's everyday balance is drawn by day for the last 14 days, as a smooth line with today's change; the account tiles' lines too. No migration.
- **Small fixes** (MON-99, PR #99, merged, deployed): Links to Plan always open the view they name, the header's logo leads to Overview, phones show no subtitles, and buttons, card heads and the net worth arrow are aligned. No migration.
- **Dark home screen icon** (MON-94, PR #94, merged): with a larger mark; the owner's check on the iPhone is open. An app already added has to be removed and added again to show it. No migration.
- **Larger balance, calmer dark mode** (MON-93, PR #93, merged): the everyday balance takes half of Overview's row on a computer and is larger on a phone, net worth has a taller strip, and in dark mode the balance, main buttons and everything chosen are brown instead of cream. No migration.
- **Large amounts** (MON-89, PR #92, merged): in Geist's digits, with small, quiet decimals and currency. No migration.
- **Older website icons** (PR #89, merged): a website's icon also loads from an older ICO file that holds only bitmaps, such as rb.cz's ([ADR 0013](decisions/0013-account-pictures.md)). No migration.
- **An account's page opens with its newest entries** (MON-144, PR #143, merged), as Transactions does, with "Show older"; both use `LongList` and `useFound`. With one and with five years of invented entries in one account it draws 2,151 elements (before 21,908 and 99,668), and the entry sheet opens in 0.04 s (before 0.26 and 1.2 s), at a quarter of a computer's speed. `e2e/long-list.spec.ts`. No migration.
- **The logo ripples while the app opens** (PR #142, merged): when the server takes longer than half a second, the service worker shows `/opening.html`, a stored page with the moving logo, until the page has come ([ADR 0012](decisions/0012-offline-entry.md)). It works from the second opening on, once the worker is in place. `e2e/offline-open.spec.ts`, `src/app/_outbox/sw.test.ts`. No migration.
- **Launch image on iPhones** (PR #141, merged): the logo instead of an empty screen until the first page comes. It hides the wait, probably Vercel waking the server (one sample: first answer 1.1 s, then about 0.12 s), and does not shorten it. An app already added has to be added again. `e2e/launch-image.spec.ts`. No migration.
- **Words level with their icons** (PR #126, merged). Text lines were up to 1/64 px short of whole pixels, so Chromium drew words a pixel too high, most visibly in card titles ([ADR 0007](decisions/0007-subfloor-ui-foundation.md)). No migration.
- **A switch in Settings hides numbers** (MON-145, PR #144, merged, [ADR 0023](decisions/0023-hiding-numbers.md)): every amount and percentage is `•••`, on this device only, also offline; names and the shapes of charts stay. `e2e/hide-numbers.spec.ts`. No migration.
- **Three small flaws from the web quality audit** (MON-149, PR #145, merged). Notes on coloured cards are strong enough to read in the light theme (WCAG AA); Settings fits a 320 px phone, its cards now with the mockup's side padding, which the card's own used to override; Language, Devices and passkeys, and Data skip no heading level on a phone. `e2e/a11y.spec.ts`. No migration.
- **Tests for the money logic behind the screens** (MON-146, PR #146, merged), `src/app/_lib/money.test.ts`. Each of the ten mistakes planted in `money.ts` now fails a unit test; before, the full suite caught two. Vitest has stand-ins for `server-only` and `next/root-params`, so tests can import `src/app/_lib`. The app does not change.
- In review (branch `test/export-columns`): **the export cannot lose a field unnoticed** (MON-147). `src/server/money/transfer-file-columns.test.ts` fills every ledger column, exports, imports and compares; a new column or table fails it until the file carries it or the test says why not. The one setting that was missing, a closed values reminder, is now in the file; older files still import. No migration.

## Next step

**Owner:**

1. Review and merge MON-147, then the checks in MON-140. Open an amount field on the iPhone that offered the code (MON-109).
2. The launch image and the rippling logo are deployed: open the app once with a connection, then add the app to the iPhone's home screen again and look at the icon in light and dark, and at the logo while the app opens after a long pause; try `rb.cz` in the deployed app; add a private debt account (MON-71) (MON-57's check of a real bank's address is the `rb.cz` try).
3. MON-37: the Healthchecks.io alert (runbook "Cloud backups" step 9).
4. MON-6 and MON-7: the walkthrough, then H-1 and H-4.

**Then:** the owner picks the next task from the Backlog.

## Blockers and open questions

- **Owner, still unconfirmed:**
  - `turso db shell moneyverse "PRAGMA foreign_keys"` prints `1`.
  - The `e2e` check is required in branch protection (optional).
- **On 2026-12-27:** check H-3's idle rule and read Vercel Hobby's limits.
- **Waiting for the owner or H-4:** O-14.
- **Open questions:** Q-1, Q-3, Q-6 and Q-8 to Q-10 ([SPEC](SPEC.md#planning-and-open-questions)).

## Last verified

- **Commands:** format:check, lint, typecheck, 793 tests, the production build and `pnpm e2e` (413 passed, five skipped) all passed.
- **Revision:** branch `test/export-columns`, from `main` at `b961d57`, with this commit's changes.
