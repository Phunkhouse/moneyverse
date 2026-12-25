# Walkthrough checklist

The acceptance criteria marked *walkthrough* in [SPEC.md](SPEC.md) are checked by the owner on the real app: on the phone (installed to the home screen) and on a computer at about 1280 px. Tick each one in SPEC.md with the date when it passes, or note what failed.

Automated tests already cover the same flows with invented data (`pnpm e2e`); this is the human check on real devices.

## Before you start

- Production is migrated (`pnpm db:migrate:prod` ends with all tables present) and you are signed in.
- Use a test account and category you can delete afterwards, or do this after backups exist, so real entries are safe.

## AC-14 Install and layout (R-24)

1. **iPhone (Safari):** open https://money.david-krapka.eu, Share → Add to Home Screen. The icon is "mv" over a terracotta spot on a dark tile; the name is "moneyverse".
2. **Android (Chrome):** menu → Install app (or Add to Home screen).
3. Open it from the home screen: it starts without the browser bar, on Overview, signed in.
4. Launch screen: with the phone in dark mode it is light (cream, #f6f1ea); a manifest cannot follow the system theme. Note whether that bothers you (from the PR #4 review; MON-6).
5. On a computer at about 1280 px: the header at the top has the logo, the four tabs and a round + at the right end; nothing overlaps or scrolls sideways.

## AC-1 Quick add in 3 taps (R-1)

1. On the phone, tap **+**. The keypad is ready.
2. Type an amount (for example 129). The account used last and **Today** are already selected.
3. Tap a category, then **Save expense**: two taps after the amount (3 at most passes).
4. A toast says "Saved 129 Kč · …"; the entry is at the top of Transactions.

## AC-3 Undo, edit and delete (R-3)

1. Right after saving, tap **Undo** in the toast: the entry disappears.
2. Save another entry, open it from Transactions, change the amount, save: the list and the account balance change.
3. Open it again, **Delete transaction**: it disappears; **Undo** brings it back.
4. Check that Charts (spending by month) moved accordingly.

## Past descriptions in quick add (MON-113)

1. In quick add, type an amount, tap **What** and type the start of something you bought before: it is listed with its last category and date.
2. Tap it: the category and **Description** are filled in. Change either; the other stays.
3. A category that isn't there yet is added in Settings → **Categories**.

## AC-6 Monthly investment values (R-8)

1. After a month has turned, Overview shows "… investments need their … value." Tap **Enter**.
2. All investment accounts are on one screen. Enter values for some, leave one empty, save.
3. The empty one shows "carried over" on its account page for that month; the others show the value.

## AC-7 Net worth over a period (R-10)

1. Calculate by hand the net worth at the end of last month: the sum of every account's balance (debts negative; EUR and USD at that day's ČNB rate, as shown on the account).
2. On Charts, hover or tap that day in the net worth graph, or move to it with the arrow keys: the amount above follows. It matches your calculation (shown in whole crowns; the graph's hidden table has the haléře).
3. Choose **Accounts**: on the same day the amounts under the graph, debts negative, add up to the one above.
4. Try each period, and **Custom** with two days of your choice. A period longer than your history is greyed out. The last day is always the net worth on Overview, unless Custom ends earlier.

## AC-13 Export and import (R-18)

1. Overview → Settings → **Data** → **Download file**. A file `moneyverse-YYYY-MM-DD.json` downloads; keep it somewhere private (never in the public repository).
2. Importing needs an empty app, so it is checked by the automated test; you can try that the button refuses a second import ("The app already has data").

## AC-16 One language everywhere (R-25)

1. The app is in English until you choose otherwise. Visit every screen (Overview, Accounts, an account, Transactions, Plan, Charts, Categories, Data, a 404 such as /neexistuje) in light and dark.
2. Settings → **Language** → Čeština: the page loads again in Czech, and another signed-in device follows when it next opens a page. Visit the screens again, then choose English back.
3. Signed out, the sign-in page is in the language this device last used; a device that never had one gets Czech if it is set to Czech or Slovak, else English.
4. Every text is in the chosen language; amounts and dates look like 1 234.50 Kč and 26 November 2026 in English, 1 234,50 Kč and 26. 11. 2026 in Czech.
