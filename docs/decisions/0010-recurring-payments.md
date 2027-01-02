# 0010. Recurring payments confirmed by the user

Date: 2026-12-22  
Status: accepted

## Context

Rent, subscriptions, salary and savings transfers repeat (R-15, R-16, AC-11, MON-34). The owner decided on 2026-12-22 that a due payment waits for a tap (Q-5, confirming A-7) and repeats every month, 3 months, 6 months or year, never weekly; and on 2026-12-21 that one month can be skipped without ending the payment (R-30). Confirming handles money, so it must record a payment once.

On 2026-12-24 the owner added any other number of months or years, still without weeks (MON-96).

On 2027-01-02 the owner asked for payments that confirm themselves at a set time, so that one that never changes needs no tap.

## Decision

- **Two tables** (migration `0007_recurring`): `recurring` is the payment with its cadence and first day; `recurring_month` is the decision for one calendar month, a transaction or a skip.
- **The cadence is one number of whole months**, 1 to 120 (migration `0019_custom_repeat`); 2 years are 24. The form names 1, 3, 6 and 12 and offers the rest as "Custom…", in months or years. Whole years are shown as years, so 12 months entered as custom are "Yearly". The limit of 10 years is a proposal.
- **What is due is computed, never stored.** There is no daily job. An undecided month stays "Nepotvrzeno", however late, and is in no balance or report.
- **A payment is due at most once a calendar month**, so payment and month are the key of a decision. Confirming checks and writes in one database transaction: a double tap or a second tab gets the first transaction back.
- **The confirmed transaction is an ordinary one**, dated on the due day and editable. Another amount or day can be given for one month. Its id in `recurring_month` is not a foreign key: deleting the transaction makes the month unconfirmed, and Undo, which restores the same id, confirms it again.
- **Only a day that has come can be confirmed;** a month ahead can be skipped.
- **The day is that of the first date.** In a shorter month it is the last day. Editing changes what is still to come, from the first undecided month; decided months stay.
- **A payment can confirm itself** (migration `0025_automatic_confirmation`): off by default, at a time of the due day in Czech time, noon unless another is chosen. `automatic_at` is the time, and `automatic_from` the day it was turned on: months due before it keep waiting for a tap. A payment due on that very day counts, even when its time has already passed: it is recorded as soon as the switch is saved. Changing the time keeps that day.
- **It is recorded when the app is next opened after that time,** before the transactions are read (`confirmAutomatic`), with the saved amount and the due day's date, for every month that has passed. So it is there whenever someone looks or exports. An app left open loads anew when it is looked at again after the time. A backup made before the app is opened does not have it yet.
- **It decides a month only once.** A month confirmed, skipped or deleted before is left to a tap, also after an export and import. So is a payment whose account or category is archived.
- **Ending** keeps the history. An archived account or category blocks confirming until another is chosen.
- **The next due day is found from the schedule**, not from the 12 months the calendar shows ahead: a payment every 2 years can be due later. Past the calendar's end it is shown with its year.
- **The calendar shows calendar months**, not the user's own month (ADR 0008): it is a grid of weeks. Its totals are for that month, planned payments included, skipped ones not.
- **Export** carries payments and decisions without a new file version.

## Alternatives considered

- Recording automatically: balances would hold payments that may not have happened, and it needs a daily job. The owner chose the tap, and on 2027-01-02 this for single payments, each turned on by hand.
- A job that records automatic payments at their time: Vercel Hobby runs a job once a day, somewhere within an hour, so it could not keep a chosen time. Nobody sees the difference from recording when the app is opened.
- Storing future occurrences as rows: every edit would have to rewrite them.
- A column on the transaction: a skipped month has no transaction to hold it.

## Consequences

- SQLite changes a check only by rebuilding the table. Dropping the old `recurring` would delete every decided month if foreign keys were on; the migrator turns them off, and `0019` also keeps a copy and puts back what is missing (`src/server/db/migrations.test.ts` checks both).
- Changing the cadence while a shorter month is next can move a payment on the 31st to that month's last day; the form shows the date.
- A payment entered by hand as well is counted twice; nothing matches the two.
- The app does not ask the bank: an automatic payment that failed or changed its price is still recorded with the saved amount, until the user corrects it.
- Opening a screen can write to the database. Each month is checked and written in one transaction, so screens that load together record it once.
- Weekly payments would need another key than the month.
