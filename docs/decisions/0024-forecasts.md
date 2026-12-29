# 0024. Forecasts and their rounds

Date: 2026-12-29  
Status: accepted

## Context

The owner wants to test whether another way of paying costs less, for example single tickets against a yearly pass (MON-122). A forecast follows the spending of one category over a period and compares it with a cost to beat. Budgets are monthly and a category is in one of them at most ([ADR 0021](0021-custom-budgets.md)), so they cannot be stretched to cover this.

The owner decided on 2026-12-26 the name "Forecasts" and the design, and on 2026-12-29:

- How the pace, the range and the states are calculated (below).
- A finished round keeps the cost it was measured by. A new cost counts for the current round and later ones.
- A forecast is deleted with its past rounds, with Undo right after. It cannot be ended early; one that should stop after its round has "Start again when it ends" switched off.

## Decision

**What it follows**

- One expense category, main or sub. A main one includes its subcategories, whatever budgets they are in. Several forecasts may follow the same category, as they are never added together.
- Spending always comes from the transactions and is never stored, so correcting an old entry also corrects a finished round. Other currencies count in CZK at the day's rate, as in budgets; the cost is in CZK.
- An archived category stays followed and its spending counts, but it cannot be chosen for a new forecast. Categories cannot be deleted. A subcategory moved under another main one takes its spending, past too, to a forecast of that main one, as in budgets.

**Rounds**

- A round lasts from its first day until the day before the same day `months` later, or before the last day of a shorter month. Every round is counted from the forecast's start, so one from the 31st returns to the 31st.
- Rounds are worked out from the start, the length and "Start again when it ends", not stored. Changing the start, the length or the category therefore changes finished rounds too; only the cost is kept.
- Once "Start again when it ends" is switched off in a later round, that round is the last one and those before it stay. The day it was switched off is kept for this (`stopped_on`), and is empty when it was in the first round. Switched on again, the rounds go on from the same start (added with MON-126).
- A cost counts from a day on, and a round is measured by the one that counted on its first day. The cost of a forecast that has ended for good can still be corrected: its last round is the current one.

**Calculation** (`computeForecast`, MON-124)

- Pace: spent ÷ days so far, also those without a purchase. Forecast: spent + pace × days left.
- Range: the same with the slowest and the fastest of the whole time and each third of it.
- No forecast in the first 30 days; for a period under 6 months, in the first sixth of it, but at least 14 days.
- States: too early to tell; on track; too close to call while the range crosses the cost; not working out; it paid off; it didn't pay off, as soon as spending reaches the cost.
- Forecast amounts are rounded to 50 Kč, but never under what is already spent. Those of a finished round are exact. States are decided on exact amounts.
- A round has its final verdict the day after its last one. An entry dated ahead counts today, and one without a rate not at all, as in budgets.
- A refund is an income in this app, so it does not lower the spending.

**Storage** (migrations `0023` and `0024`)

- `forecast`: name, category, what it is compared with, start, length of 1 to 24 months, whether it repeats, and the day it stopped. Its key refuses an income category and another user's.
- `forecast_cost`: a cost in CZK minor units, above 0, from a day on.

**Export** writes them under a new key, `forecasts`, and keeps the file version. An older file imports without any.

## Alternatives considered

- A stored row per round: it would also keep the old start, length and category, but something has to create each round on time, and the rows can disagree with the forecast.
- One cost for all rounds: less to store, but a new price would change past verdicts. Offered to the owner, who chose to keep them.
- Ending a forecast early with a verdict for the shorter time: the cost would have to shrink with it to be fair. Offered to the owner, who chose only deleting.

## Consequences

- Correcting an old transaction, or moving a category, can change a finished round's verdict.
- The form says that finished rounds are recalculated once the start, length or category is changed, and their verdicts are in a card of their own, a line each (owner, 2026-12-29, MON-126).
- The previous release ignores the new tables, so going back to it needs no migration.
