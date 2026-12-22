# 0008. A month that starts on a chosen day

Date: 2026-12-22  
Status: accepted

## Context

People paid in the middle of a month think of it as payday to payday. Mockup 13 ("Your month") lets the month start on another day, which changes the period behind Přehled, Transakce, Grafy, Účty and the investment values (R-31, MON-32). The owner decided on 2026-12-22 to build it now, with a calendar month or a set day, and to name a period after the month most of its days are in.

## Decision

- **Setting:** one number per user in a new table `user_setting` (migration `0005_user_setting`): 1 is the calendar month and the default, 2 to 28 a set day, 31 the last day of every month. The 29th and 30th are not offered, because not every month has them. A row exists only once the user chooses.
- **A month keeps its `YYYY-MM` name everywhere.** Only its first and last day depend on the setting, through `monthOf`, `firstDayOf` and `lastDayOf` in `src/server/money/calendar.ts`. The start is a required argument, so a forgotten one is a type error.
- **Names go by the start day:** up to the 16th, the month it starts in (8 November to 7 December is November); from the 17th, the next one (25 November to 24 December is December). This is the month with most days, except for a start on the 16th: 16 February to 15 March has more days in March but stays February. Counting each period on its own would give two Marches and no February.
- **Nothing stored changes when the setting does.** Transactions have days. An investment value keeps its month's name, so November's value stays November's and now counts for that month's new last day, with that day's exchange rate.
- **Values are due** from the first day of the user's month, for the one that ended.
- **"This year"** (R-28) runs from the user's January to their December.
- **Export** carries the setting without a new file version; importing a file without it leaves the user's own.

## Alternatives considered

- "When salary arrives", as the mockup also offers: months would vary in length, the current one would have no known end, and a late, missing or second salary needs its own rules. Left for its own task.
- Storing each period's first and last day with its values: exact history after a change, but two kinds of month to combine in every report.
- A column on `user`: that table belongs to Better Auth.

## Consequences

- Changing the start regroups the whole history, past charts included. There is one setting, not one per period, so a new payday also moves old months.
- Budgets (R-14) and recurring payments (R-15) should take the same start.
- Revisit when the salary option is wanted, or when past months must keep the start they had.
