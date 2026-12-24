# 0010. Recurring payments confirmed by the user

Date: 2026-12-22  
Status: accepted

## Context

Rent, subscriptions, salary and savings transfers repeat (R-15, R-16, AC-11, MON-34). The owner decided on 2026-12-22 that a due payment waits for a tap (Q-5, confirming A-7) and repeats every month, 3 months, 6 months or year, never weekly; and on 2026-12-21 that one month can be skipped without ending the payment (R-30). Confirming handles money, so it must record a payment once.

On 2026-12-24 the owner added any other number of months or years, still without weeks (MON-96).

## Decision

- **Two tables** (migration `0007_recurring`): `recurring` is the payment with its cadence and first day; `recurring_month` is the decision for one calendar month, a transaction or a skip.
- **The cadence is one number of whole months**, 1 to 120 (migration `0019_custom_repeat`); 2 years are 24. The form names 1, 3, 6 and 12 and offers the rest as "Custom…", in months or years. Whole years are shown as years, so 12 months entered as custom are "Yearly". The limit of 10 years is a proposal.
- **What is due is computed, never stored.** There is no daily job. An undecided month stays "Nepotvrzeno", however late, and is in no balance or report.
- **A payment is due at most once a calendar month**, so payment and month are the key of a decision. Confirming checks and writes in one database transaction: a double tap or a second tab gets the first transaction back.
- **The confirmed transaction is an ordinary one**, dated on the due day and editable. Another amount or day can be given for one month. Its id in `recurring_month` is not a foreign key: deleting the transaction makes the month unconfirmed, and Undo, which restores the same id, confirms it again.
- **Only a day that has come can be confirmed;** a month ahead can be skipped.
- **The day is that of the first date.** In a shorter month it is the last day. Editing changes what is still to come, from the first undecided month; decided months stay.
- **Ending** keeps the history. An archived account or category blocks confirming until another is chosen.
- **The next due day is found from the schedule**, not from the 12 months the calendar shows ahead: a payment every 2 years can be due later. Past the calendar's end it is shown with its year.
- **The calendar shows calendar months**, not the user's own month (ADR 0008): it is a grid of weeks. Its totals are for that month, planned payments included, skipped ones not.
- **Export** carries payments and decisions without a new file version.

## Alternatives considered

- Recording automatically: balances would hold payments that may not have happened, and it needs a daily job. The owner chose the tap.
- Storing future occurrences as rows: every edit would have to rewrite them.
- A column on the transaction: a skipped month has no transaction to hold it.

## Consequences

- SQLite changes a check only by rebuilding the table. Dropping the old `recurring` would delete every decided month if foreign keys were on; the migrator turns them off, and `0019` also keeps a copy and puts back what is missing (`src/server/db/migrations.test.ts` checks both).
- Changing the cadence while a shorter month is next can move a payment on the 31st to that month's last day; the form shows the date.
- A payment entered by hand as well is counted twice; nothing matches the two.
- Weekly payments would need another key than the month.
