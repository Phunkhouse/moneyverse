# 0011. Totals shown in EUR or USD

Date: 2026-12-22  
Status: accepted

## Context

Totals, budgets and charts are summed in CZK ([ADR 0003](0003-money-and-currencies.md)), and R-23 also asks to see them in EUR or USD (MON-60). The open question was the rate for past months. The owner decided on 2026-12-22: each month's own rate, and budgets shown converted but set in crowns.

## Decision

- **Setting:** `display_currency` in `user_setting` (migration `0008_display_currency`), CZK by default, chosen in Nastavení, one per user. The allowed values are checked by the ledger, as for icons: a check in the database would mean rebuilding the table.
- **Sums stay in CZK and are converted once, at the end**, in `src/server/money/display.ts`:
  - a month's figure at the rate of the user's month's last day ([ADR 0008](0008-your-month.md)), or today's while it runs,
  - a day's total, an entry and a recurring payment at that day's rate,
  - the calendar's sums at the last day of the calendar month.
- **Averages, range totals and percentages** come from the converted months, so they agree with the charts.
- **Budgets are set, stored and judged in CZK.** Only the amounts shown are converted, so the rate never puts anyone over budget.
- **Accounts and entries keep their own currency.** The "≈" line appears when it is not the one shown. A day whose entries all are in the shown currency is summed exactly, without a rate.
- **Rates:** an estimated one is marked as before (AC-15). While the chosen currency has no rate at all, totals stay in crowns and Nastavení says why.
- **Export** carries the setting without a new file version; importing a file without it leaves the user's own.

## Alternatives considered

- Today's rate for every month: percentages as in crowns, but every past figure would move daily.
- Each entry converted straight to the shown currency at its day's rate: exact for someone who spends in euros, but every report would need its sums per currency, and balances have no single day.

## Consequences

- Growth in EUR or USD includes the rate's own movement, so a steady rent in crowns can show +1 %. Grafy says so.
- A month's spending in euros can differ by a little from the sum of its euro entries: they go through CZK at their day's rate and back at the month's.
- Revisit when someone keeps most of their accounts in another currency.
