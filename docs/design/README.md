# Design source of truth

The approved design is the owner's redesign of 2026-12-16, in two parts:

- **[Mockups](mockups/)**, 19 boards: they decide layout and content.
- **[Clickable prototype](prototype/moneyverse-prototype.html)**: it decides dark mode, behaviour and whatever the mockups don't show.

Open the files in a browser. They load DM Sans from Google Fonts, so they look right only when online. All numbers are invented sample data, and all copy is English; the app has it in English and Czech ([ADR 0016](../decisions/0016-languages.md)).

The app rebuilds the design as React components with SCSS Modules ([ADR 0002](../decisions/0002-custom-ui-kit.md)) on Subfloor ([ADR 0007](../decisions/0007-subfloor-ui-foundation.md)). Where code and design differ, the design is what is intended; report the difference.

**The app is moving to this look step by step.** Colours, type, the kit and the charts have it (MON-20), and so do the logo and icons (MON-21), the navigation (MON-22), the spot icons (MON-23), Přehled's layout (MON-24), Účty's (MON-25) and an account's page (MON-26), account icons and colours (MON-27), Transakce (MON-28), quick add (MON-29), the investment values sheet (MON-30) and Grafy (MON-31); the other screens' layouts still have the former one. The former design is in Git at `46dcde7`, in this folder.

## Boards

| Phone (390 px) | Desktop (1440 px) |
| --- | --- |
| [Přehled](mockups/01-overview.html), [first run](mockups/02-overview-first-run.html), [states](mockups/03-states.html) | [Přehled](mockups/d1-overview.html) |
| [Účty](mockups/04-accounts.html), [account detail](mockups/05-account-detail.html), [account icon](mockups/12-account-icon.html) | [Účty](mockups/d2-accounts.html) |
| [Transakce](mockups/06-transactions.html), [quick add](mockups/07-add-transaction.html), [investment values](mockups/08-investment-values.html) | [Transakce](mockups/d3-transactions.html) |
| [Grafy](mockups/11-charts.html) | |
| [Budgets](mockups/09-plan-budgets.html), later: [calendar](mockups/10-plan-calendar.html) | [Budgets](mockups/d4-budgets.html) |
| [Settings](mockups/14-settings.html), each setting's page included | [Settings](mockups/d5-settings.html) |

The [logo](mockups/logo.html) has its own board. Screens without a design (sign-in, invite, categories, export, errors) follow the same system (MON-36, see "Screens without a board" below).

The boards also show things that are not in the redesign. The decisions below win: no calendar yet, and no converted preview while typing.

## Product and interaction principles

- Mobile first, desktop as well (C-4). Navigation shows icons only (owner, 2026-12-23, MON-87): Overview, Transactions, Accounts, Plan and Charts, the current one on a filled round. Phone: they float at the bottom in a pill, with a larger round **+** beside it; each screen's top row has the logo, or the way back on a screen below another one, then the title alone and the gear (a screen's subtitle shows from 760 px only, MON-99). From 760 px: a full-width header with the logo, which leads to Overview, the pill in the middle, and the gear and **+** at the right end; an icon's name shows on hover and keyboard focus. Content is up to 1120 px wide, and sheets are centred dialogs.
- Entry speed first (W-4, RK-3): the add sheet opens with the amount keypad ready; on desktop, typing digits goes to the amount and Enter saves. A category is chosen in a search that shows the recent ones first, so an entry with one takes three taps after the amount (AC-1); the last account and today are pre-filled. Saving shows a toast with Undo, not a dialog.
- Exact values on hover or tap in every chart (AC-7), with a crosshair and a tooltip.
- Light, dark and "Podle systému" themes.
- Keyboard access, visible `:focus-visible` rings, reduced motion respected, and a label in the user's language for every control, icon-only ones included. Touch targets are 44 px, also where a board draws a control 38 px tall.
- Amounts use tabular figures and the language's formats (Czech `1 234,50 Kč`, `26. 11. 2026`; English `1 234.50 Kč`, `26 November 2026`). Amounts in another currency show their own currency, with "≈" and the converted value below.

## Visual system

Warm, flat and quiet: cream background, tinted panels, dark ink for everything that acts (in dark mode a brown, MON-93). No shadows, transparency or blended colours on surfaces; only the phone's dock and its **+** have a shadow, because they float over the content.

### Colours

The prototype's last block of styles, marked "2026-12 redesign", holds the final values. The older blocks above it are leftovers that it overrides, and so is the hidden design system page in the file: don't copy from them.

| Role | Light | Dark |
| --- | --- | --- |
| Background | `#f6f1ea` | `#1c1815` |
| Panel (hero, segmented control, active pill) | `#efe4d6` | `#2a241f` |
| Surface (cards, chips, fields) | `#fbf8f3` | `#241f1b` |
| Line | `#e3d9cc` | `#3a332c` |
| Ink | `#2a2420` | `#f3ece3` |
| Primary buttons, everything chosen and the **+**: ground, words (MON-93) | `#2a2420`, `#f6f1ea` | `#5a4c3f`, `#f3ece3` |
| The everyday balance's ground, figure, quiet words, trend, below zero (MON-93) | `#2a2420`, `#f6f1ea`, 82 % of the figure's, `#c9b8a3`, `#f0937f` | `#453a30`, `#f3ece3`, `#d6cabb`, `#d8c3a5`, `#ffab98` |
| Secondary ink | `#6f655c` | `#c2b5a6` |
| Third ink | `#6f655c` (prototype: `#7a6f64`) | `#a49686` |
| Accent (links, section icons), soft | `#93492f`, `#f1e4d6` | `#e3a68a`, `#3a2c24` |
| Positive, soft | `#3f6e4c`, `#e2eadf` | `#93c29a`, `#2c3a2e` |
| Negative, soft | `#a33a2a`, `#f4ddd6` | `#f0937f`, `#43261f` |
| Warning, soft | `#80612a`, `#f3ead6` | `#e0c07e`, `#3a3122` |

Named colours for icons, charts and tints: terra `#b8694c`, sage `#6e8a6f`, ochre `#c09a4f`, plum `#7d6280`, slate `#5b7894`; for accounts also clay `#a07e68` and stone `#8c8279`, and since MON-70 teal `#3f8f8c`, olive `#8d8b3a`, rose `#c9849a`, sky `#74a6c2` and indigo `#6464ad`. The small text on a row tinted by any of them has at least 4.5:1 in both themes. Chart series 1 to 4 are slate, terra, sage and plum (dark: `#86a3bf`, `#d38a6c`, `#93ad93`, `#a98bac`). The account groups keep one colour everywhere: Každodenní ochre, Spoření sage, Investice slate, Penze plum.

### Contrast

Small text needs 4.5:1, which the axe checks enforce. Where the design falls short, the app differs (MON-20):

- **Third ink in light** reaches 4.36:1 on the background and 3.91:1 on a panel in the prototype. The app uses the secondary ink's value for it, as the boards do: at least 4.53:1 on every ground.
- **Secondary ink in light** is 4.47:1 on `#ebe3d8` (the boards' segmented control) and 4.35:1 on `#f4dcd5`. It passes on the background, panels, surfaces and account tints. The app's segmented control stands on the panel colour with ink words.
- **The change badge in dark** uses dark's positive colour (5.9:1). When the prototype follows the system's dark theme, it keeps the light one, at about 2.6:1.

### Type

DM Sans, weights 400 to 600. In large figures the digits, separators and signs are Geist 500, all of one width (owner, 2026-12-23, MON-89, variant C of [three](https://claude.ai/artifact/KFuGeXFyHznaRKN8ZMWsrH)); letters stay DM Sans. The file, `src/ui/fonts/geist-digits.woff2`, has only those characters.

| Use | Size and weight |
| --- | --- |
| Everyday balance | up to 60, 72 beside the tiles, smaller when it would not fit, Geist |
| An everyday account's amount | 17; up to 21 on desktop, Geist |
| Net worth on Přehled | 20; 24 on desktop, Geist |
| An account's balance, entry amount | 40 to 52 by the width (56 on desktop and in quick add), Geist |
| Net worth on Účty | 32 to 40 by the width, Geist |
| Group totals | 26, Geist |
| Other totals (Grafy, a month's in Transakce and Plán) | 18 to 24, Geist |
| Screen title | 26 (32 on desktop), 400 |
| Sheet title | 18, 600 |
| Body, names, amounts | 15, 400 |
| Banners and buttons | 14; buttons 600 |
| Section headings, links, chips | 13; headings 600 |
| Details under a name | 12, 400 |

Choosing something never changes its weight, or its words would get wider and move what is around them (owner, 2026-12-25, MON-118). A fill or a ring shows the choice: pills are 500 and filled; tiles, picture names and calendar days are 400 and filled; the open setting and a list's chosen option have a thin ring in ink. Today stays 600 in the calendar, as it marks the date.

In a large figure the currency and the decimals are 56 % of its size, at least 12 px, in the secondary colour, or in the amount's own when it is red or green; on tinted cards they are a little darker, for 4.5:1. Letter spacing is -0.01em. A screen reader gets the amount in one piece. The kit's `Figure` (or `Money` with `figure`) draws it. Amounts in lists stay in DM Sans, in one size.

### Shapes and components

- **Corners:** cards 22 px, banners 18, rows 16, buttons, chips and pills fully round. Sheets are square, with a handle.
- **Spacing:** 28 px at a phone's sides; sections 32 to 52 px apart.
- **Buttons:** ink with background-coloured text, in dark mode brown with light text (owner, 2026-12-23, MON-93), as chosen chips, segments, tabs and days, the **+** and the header's hover labels; the toast stays on ink; secondary ones are a surface with a line; destructive ones are negative on its soft colour. An icon stands 8 px before the words. In a card's head the title is centred on a button, and shares its baseline with a link or words (MON-99).
- **Icons:** thin line icons. In rows, a "spot icon": the line icon over an offset, half-transparent circle in one of the named colours (R-26, R-27). `src/ui/kit/SpotIcon.tsx` holds the drawings, `src/server/money/types.ts` the names and each icon's own colour (`ICON_COLORS`). Accounts and categories choose from the same 64 (owner, 2026-12-23, MON-70), all in view under seven group names, with a search above them that also knows related words (`iconWords` in the texts). A new category's default is a tag, or a banknote for income. **Adding an icon:** a name in `ICON_GROUPS`, a colour, a drawing, and its name and words in both languages; TypeScript asks for each. Names are stored and exported, so none is renamed or removed.
- **A category's colour** (MON-74, [ADR 0019](../decisions/0019-category-colours.md)): one of the accounts' 12, chosen under the icons, which then all show in it; until chosen, a main category has its icon's. A subcategory has a switch above the colours to take its main category's, on for a new one. The colour is also its bar's.
- **Save stays in view** in the forms with icons (owner, 2026-12-23, MON-70): pinned to the sheet's end as quick add's, with what went wrong beside it. A failed save goes to the first wrong field.
- **Rows:** on Přehled, accounts are rows tinted by their colour (13 % over the surface, the most that keeps the small text at 4.5:1); on Účty, light rows inside a tinted group card.
- **Charts:** an ink line over a flat, tinted area, with a spot on the last value.
- **First steps:** a checklist on Přehled until there is both an account and an investment (owner, 2026-12-21; the boards don't say when it goes).
- **Everyday balance** (owner, 2026-12-23, MON-78, [ADR 0020](../decisions/0020-everyday-balance.md)): Přehled's key figure, on ink, or on its own brown in the dark theme (owner, 2026-12-23, MON-93, [boards](https://claude.ai/artifact/4GxcMb6AchYphRqRvvfgd9), page "B, half width"). Under it, over the full width, are the last 14 days (see "Balance by day"). Below or, from 1100 px, beside it, sharing the other half of the row, stands a tile for each account in it, in the account's colour and its own currency, credit cards last. On a phone the unit is left out where it is the total's, and long amounts stand two in a row instead of three. A foreign account shows its converted value instead of its type. The switch is in the account's form, which the boards don't have.
- **Balance by day** (owner, 2026-12-25, MON-110, variant A1 of the [boards](https://claude.ai/artifact/St3rTpyN57rZW5EhS9SUqT)): the everyday balance at the end of each of the last 14 days, today last, joined by a smooth curve that passes through every day and never goes above or below the two it joins. All days are at today's rate, so only money moves the line. It is one plain line: the boards' dot for today and brighter last stretch are dropped (owner, 2026-12-25). Under it stand the first day's date and "Today −640 Kč", or "no change". The height covers at least 8% of the balance, so a small purchase looks small. With fewer days the line starts at the first one, with "Started 20 Dec" beside it, or under it when there is no room. On a computer, pointing at a day shows its date, change and balance instead; a tap or click opens Accounts. The account tiles' small lines cover the same 14 days, in the account's own currency. After a payday the whole 14 days stay (owner): the line is not shortened, although the boards draw that situation.
- **Lines of the groups on Účty** (owner, 2026-12-25, MON-114): Everyday and Savings have the same line by day, for the last 30 days. Investments and Pension stay monthly, for up to 12 months, because their values are stored per month, without a day; they are drawn in the same smooth way. Under each line stand where it starts ("26 Nov", "January 2026") and the change since then, or "no change"; Overview has today's change instead. Pointing on a computer shows a day, or a month, with its change and balance.
- **Net worth on Přehled** (MON-78): a strip under the tiles, about 75 px tall on a phone and 90 on desktop (MON-93), with its name above the amount, this month's change in percent and, from 760 px, its line; the arrow is at the right end at every width; it opens Účty. The line has a point per week, for up to a year, and is smooth like the everyday balance's (owner, 2026-12-25, MON-114). Investments and pensions have one value per month, so between two of them they move evenly instead of jumping on a made-up day. Its chart, by month, is on Grafy only.
- **Accounts on Přehled:** at most 6, the ones with the most transactions in the last 90 days first, whatever their type, then the largest (owner, 2026-12-23, MON-76; the board doesn't say). They stand in Účty's order of groups. Once the user sets their own order (MON-72), the first 6 in it, whatever their group; new accounts go last, and "Automatic" goes back.
- **Order of accounts** (owner, 2026-12-23, MON-72; not on the boards): "Change order" opens a sheet, from the end of Účty and from an icon button beside Přehled's "All". Each account has a handle to drag and two arrows, and nothing changes until Save. Účty orders within each group; quick add and the values sheet follow it.
- **Closing the values reminder** (MON-73): an X beside "Enter", in the corner of the wide card; the board has none. The message offers Undo. Values can still be entered from Účty and the account's page, which keeps marking the missing month.
- **Change this year** (R-28): today against the end of last year, or against the opening balance of an account opened this year, in the account's own currency. Money added or taken out counts (owner, 2026-12-21). Hidden for debts, a zero start, no change and tenfold growth or more. Foreign accounts show it under their ≈ Kč line (the boards leave it out; R-28 asks for each account).
- **Účty's groups:** a group's share is of all assets net worth counts; with archived accounts included, its card says how many are in its total. On a wide screen the cards fill two columns of even height in reading order.
- **An account's icon and colour** (R-27): chosen in the account's form, not in a sheet of their own as on the board. Until chosen, both follow the type and currency. The colour is also the row's on Přehled and the chart's on the account's page; the groups on Účty keep theirs. The board's "Icon set" gives each icon a colour; the app shows all in the chosen one.
- **Private debt** (MON-71): the same name in both languages, with a line in the form saying it is money lent out. Its default look is the contract icon in clay.
- **Archived accounts in net worth** (owner, 2026-12-23, MON-68): left out of net worth, the groups and their charts on Přehled, Účty and Grafy, today's figure too. Spending, income, averages and budgets always count what was paid from them. A switch, "Include archived accounts", stands under Grafy's range and in Účty's archived section when there is such an account; it is one setting on every device, and part of the export. The edit sheet says what archiving an account with a balance takes out of net worth. An archived account's own page keeps its chart. If money was moved out of an account before archiving it, past net worth looks lower without it.
- **Deleting an account** (owner, 2026-12-23, MON-67, [ADR 0018](../decisions/0018-deleting-an-account.md)): "Delete account" is the last button in an archived account's edit sheet, which the boards don't have. A sheet of its own says what goes and what stays, and asks for the account's name. A transfer that stays reads "Deleted account" in place of the name; its sheet shows its details and can only delete it.
- **Changing the type** (MON-69, [ADR 0017](../decisions/0017-changing-account-type.md)): a select in the account's edit form, which the boards don't have. A line under it says how the balance will be made. If today's balance would change, a notice above the button shows it before and after, and the button says "Change type". The icon and colour stay as they are.
- **An account's own picture** (R-29, [ADR 0013](../decisions/0013-account-pictures.md)): "Ze sady", "Z webu" or "Nahrát" in the same form, with the pictures of the user's other accounts to use again. It is a 27 px round badge, in dark too, over the account's 26 px spot, wherever the account's icon would be, with a 1.5 px gap that shows what is behind (owner, 2026-12-23, MON-85); the colour is still chosen (owner, 2026-12-22). "Z webu" takes an address and shows the icon it found before saving; a failure always reads the same and offers an upload.
- **An account's page:** archiving is in the edit sheet (the board has no place for it). A month whose value can still be entered (this one and the last) reads "Zatím nezadáno" and "—"; an older skipped month keeps the carried value, marked "převzato" (AC-6). There is no desktop board: from 1000 px the list stands beside the figure and its chart.
- **Transakce:** one list in two looks, by its own width: rows under a heading per day with the day's income less spending, or from 800 px a table with the day in each row. Transfers count in neither. A day in one foreign currency shows it beside the ≈ Kč total; a day in several currencies with no known rate says "chybí kurz". A day outside this year ends with its year (owner, 2026-12-21). The month in numbers is for all accounts and, as on the boards, on a computer only. Filter chips list the accounts with entries, the most used first; filtered by an account, transfers show as money in or out of it. The search box (R-6, owner, 2026-12-22) looks in the name, category and note as one types, together with the chosen account; there is no separate category filter. A line under the filters, which the boards leave out, says how many entries it found and what they add up to; each day's total then covers only those. An accent counts only when typed: "kava" finds "kavárny" too, "káva" does not.
- **Quick add:** the keypad stays right under the amount (owner, 2026-12-22), not at the sheet's end as on the board: there it would open off a phone's screen, and entry speed comes first (W-4, RK-3). The save button stays pinned at the bottom for the same reason. Accounts have their icon or picture in the chips too, as Transakce's filter has (owner, 2026-12-24, MON-100). On a chosen chip the tick takes its place, so no chip moves on a tap. A picture that cannot be loaded, as offline, shows the drawn icon, here and in the lists. Any other day is typed or picked in a date field, where the board has a third chip.
- **What it was** (owner, 2026-12-25, MON-113, [design](https://claude.ai/artifact/X7tMmcujSrLXNx6UheppyP), private; the search itself is from MON-102): a field in quick add opens a search in past descriptions and in categories. It is called "What", and "Category" once one is chosen. On a phone it is a sheet over the form, with a way back and the amount; from 760 px it opens under the field, and a click elsewhere closes it. Nothing typed: the last used descriptions (four on a phone, three on a computer), then six recent categories and "All categories" by main category. A description fills in itself and the category it was last saved with, which then says "Last used with …"; both can be changed, and a category alone never touches the description. When that category is archived, only the description is filled in. Expenses and incomes have their own. Typing ignores case and accents: at most five descriptions, then the categories, those that start with the text first in each. Enter takes the highlighted one: a description that starts with the text, else a category that does, else the first there is; arrow keys move through the rest. Digits typed in the search never change the amount, and after a choice Enter saves the entry. "Description (optional)" stands right under the category.
- **Investment values:** the sheet switches between last month, whose values are due, and the running one, so the board's "November values" title stays "Hodnoty investic" and the box names the day the values are for. Accounts whose value isn't due (R-9) stand under the fields as "Teď není na řadě", with when the next one is, and "Zadat teď" moves one among the fields; when none is due, all have fields.
- **Grafy:** the range covers every section. The columns show what is owned by Účty's four groups, largest at the bottom, with debts under zero; the shares are of what is owned, as on Účty. The change compares net worth with the same number of months ago, or with the first month, and hides where a percentage would mislead. Category chips (R-13) and each category's average aren't on the board. Income and spending are totals for the chosen range (owner, 2026-12-22), and keep their chart by month, which the board leaves out. There is no desktop board: net worth spans the page, the rest stands in two columns.
- **Subcategories** (R-32, no board): on Kategorie they are indented under their main one; quick add's six recent ones mix both levels, and "All categories" shows all of them under their main categories. Standing alone, a name reads "Jídlo · Ostatní" ([ADR 0014](../decisions/0014-subcategories.md)).
- **Subcategories in totals** (MON-65, no board): Přehled and Grafy list main categories, and a tap opens the parts under one ([ADR 0015](../decisions/0015-subcategory-totals.md)).
- **Custom budgets** (owner, 2026-12-24, MON-97, [mockup](https://claude.ai/artifact/QwP3mRz5w3kUUh7RJeVAXa), private): Plán lists budgets by name, each with a line of what it covers, left out when it would only repeat the name. A tap opens that budget's own sheet: name, amount, categories to tick with a search, icon, colour, and Save always in view. A category in another budget says so, and moves when ticked. "Without a budget" starts a new one from a category. ([ADR 0021](../decisions/0021-custom-budgets.md)).
- **Budget card** (owner, 2026-12-24, MON-101; boards "Budget card · situations" and "Plan · budgets" in the private mockups): Plan's card for the whole budget is one large figure, the money left or over, and a chart of what was left after each day. The line starts at the full budget, a dotted one runs from today to zero on the last day, and a thin dashed one is an even pace. It is green on or above the even pace, ochre below it and red once over, when it goes below zero and has no dotted part; the word "over" says it too. On a card at least 620 px wide the figure stands in the chart's top right corner while every line stays clear of it, which depends on the amount's length; otherwise above the chart. A date gives way when "Today" would touch it. Screen readers get a sentence with the amount spent, the budget, what is left and the days. Without a budget the card is one line and "New budget". Every situation is at `/dev/kit`.
- **Spending card** (MON-106; boards "Spending card · states" and "Overview" in the private mockups): Overview's card for a month with budgets has the amount spent, "of" the budget, and a block for each budget with spending, in its colour, with its icon, name and amount. A block's area follows its amount, but never gets too small for its text, so a very small amount looks larger than it is. The largest is first: across the top on a phone, at the left on a computer. From five on, the three largest are shown and the rest are one stone block, "Other" (owner, 2026-12-25). An amount or a word that needs more room gets it, on a phone with another row. A budget that is over has a red outline, and so has "Other" when one in it is over (owner, 2026-12-25), and the whole amount is red once the whole budget is over. Screen readers get a sentence with the total, the budget and how much is over, and a list of the blocks, with what is in "Other". Blocks are 62% of the colour in light and 50% in dark mode, which keeps text at 5.2:1 or more. With nothing spent, a dashed area says so. Without budgets, Overview compares the categories with their average, as before. Every situation is at `/dev/kit`.
- **Screens without a board** (MON-36): sign-in, invites, an unknown address and an error outside the app stand straight on the page, under a larger logo. Kategorie has two tinted groups with light rows, as Účty: spending in terra, income in sage, with the add button in the top bar. Data has the download on the panel colour and the import beside it, with a file field in Czech (the browser's own speaks the browser's language). An empty or missing screen shows its line icon over a terra spot.
- **States:** the [states board](mockups/03-states.html) has saved, carried over, loading and offline. The offline notice (R-5, MON-14) tops every screen, not only Přehled, and once entries wait it says how many, with "Zobrazit" for a sheet that lists them to change or delete. The same place says when the server refused one, does not answer, or needs a sign-in. Opened without a connection, the app is one page without a board, in the look of sign-in: "Přidat transakci", "Zkusit znovu" and the waiting entries. It returns to the app by itself.

### Brand

Lowercase "mv" in DM Sans 500 over a terra spot (half-transparent on light, 75 % on dark), with the wordmark "moneyverse" in weight 500. Beside a 20 px wordmark the mark's box is 48 px. The letters are outlines in `src/ui/brand/mark.ts`, the one source for the app, the icons and the files in [`brand/logo/`](brand/logo/): the [mark](brand/logo/mark.svg), [on dark](brand/logo/mark-dark.svg) and the [app icon](brand/logo/app-icon.svg). `pnpm icons:render` writes them all. The app icon on a phone's home screen is the dark mark on `#1c1815`, in light mode too, at 92 % of the tile (owner, 2026-12-23, MON-94, [variant A](https://claude.ai/artifact/6vcmTJHAYXP5dpywnJrEdn)); the browser tab's icon stays light.

## Open design questions

None open.

## Decided

- **No currency previews** (owner, 2026-11-28, PR #7; confirmed for the redesign and widened to the monthly values sheet, 2026-12-21): conversions happen only on the server (ADR 0003), so quick add asks for the arriving amount of a cross-currency transfer, and lists show the converted value after saving. The prototype's preview while typing and the values board's live "Net worth ≈" are not built.
- **When monthly values are due** (owner, 2026-11-28, PR #10; kept 2026-12-21): Přehled asks for **last month's** values once the month has turned (W-5), not the current month's as the design shows. The sheet can switch to the current month. With "Your month" (ADR 0008) they are due from the first day of the user's month. How often is set on each account's page (R-9; owner, 2026-12-22): monthly by default, every 3 months, twice a year, yearly or never, counted from the last value entered (or the opening one), so a missed value stays due until it is entered. Reminders are in the app only.
- **Plán tab** (owner, 2026-11-27; kept 2026-12-21): it opened a short "coming later" screen until budgets were built (R-14, MON-33). The board's Budgets and Calendar switch came with the calendar (R-15, MON-34).
- **Text contrast** (owner, 2026-11-28, PR #7): small text meets WCAG AA (4.5:1), even where that means changing a colour of the design.

### Redesign (owner, 2026-12-21, MON-18)

1. **Which source wins:** the mockups, for layout and content. The prototype decides dark mode and whatever the mockups don't show.
2. **Budgets and the payment calendar** (R-14, R-15, R-16) come after the redesign. Budgets were built on 2026-12-22 (MON-33, [ADR 0009](../decisions/0009-budgets.md)): one sheet set all of them until MON-97 gave each its own, and categories without a budget are listed apart. The calendar was built the same day (MON-34, [ADR 0010](../decisions/0010-recurring-payments.md)), with "Coming up" and a fourth first step on Přehled. Beyond the board it has "Jiná částka" for one month's amount, everything unconfirmed from any month in a card of its own, and a list of the payments to add and edit them.
3. **"Your month"** (a custom month start) was left out of the redesign, then built on the owner's word of 2026-12-22 (MON-32, [ADR 0008](../decisions/0008-your-month.md)): the calendar month or a set day, without the board's "When salary arrives". Days are chips, budgets are left out of the preview (they did not exist yet), and it opens from Nastavení. Since MON-108 it is a page of Settings instead of a sheet: a band over two calendar months shows the running month and today, and a chosen day is saved at once, with Undo.
4. **New in the redesign:** category icons (R-26), an account icon and colour (R-27), and the change this year per account (R-28). An uploaded or web account icon (R-29) came after R-27 (MON-57, [ADR 0013](../decisions/0013-account-pictures.md)).
5. **From the backlog into the redesign:** the "Vše" chart range (part of R-13), search (R-6), a value reminder per account (R-9) and offline entry (R-5). Offline entry is built last, after the new screens, and starts with a decision record.
6. **Settings:** a Nastavení screen with theme, language (MON-62), sign-out and links to Kategorie and data export, opened by a gear in the header on phone and desktop. Built on 2026-12-22 (MON-35), with "Váš měsíc" in it too. The gear ends every screen's top bar, in the place of the theme button, which the boards leave out and a phone has no room for beside it. Kategorie and Data lead back to Nastavení. "Měna součtů" (R-23) joined it the same day (MON-60, [ADR 0011](../decisions/0011-display-currency.md)): a segmented choice of Koruny, Eura and Dolary, saved at once with Undo. **Since 2026-12-25 (MON-108) Settings is a list with details**, variant C of the owner's mockups: Look, Money and Manage, each row with its current value, and signing out under them. From 760 px the chosen setting opens beside the list; on a phone it is a page of its own with the way back. Every setting has a picture. Two things differ from the boards: Categories keeps its full list (spending and income, subcategories, archived ones, editing) instead of plain tiles, and Data keeps the file field and its button.
7. **Quick add** keeps the optional note (R-1), although the mockup leaves it out. Categories are created only on their own page: AC-4 is dropped (D-9, 2026-12-25).
8. **Grafy** drops the "Zůstatky účtů" card once each account's page has its own balance chart, which then covers AC-8.
9. **Net worth is split** into the four account groups Účty uses: Každodenní, Spoření, Investice, Penze.
10. **Navigation** shows icons without names at every width (owner, 2026-12-23, MON-87), chosen from [three variants](https://claude.ai/artifact/5X9fRzECJYziJQmy34co3M): B's header and A's dock. It replaced labelled pills from 760 px and a bottom bar with the **+** in the middle.
11. **Payment calendar:** an unconfirmed payment is labelled "Nepotvrzeno", and one month can be skipped without ending the recurring payment (R-30).

Applied without a decision, because the project's rules already say so: all copy in the user's language with its formats ([ADR 0016](../decisions/0016-languages.md)), its decimal mark on the keypad, and 4.5:1 contrast for small text (see "Contrast" above).
