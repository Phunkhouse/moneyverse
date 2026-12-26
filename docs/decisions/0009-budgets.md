# 0009. Monthly budgets per category

Date: 2026-12-22  
Status: accepted; what a budget covers and how it is stored are replaced by [ADR 0021](0021-custom-budgets.md)

## Context

The owner wants a budget per spending category with progress and overspending (R-14, AC-10, MON-33). Three rules change how budgets are stored and counted, and the owner decided them on 2026-12-22: monthly limits instead of envelopes (Q-4), a changed amount counts from this month on, and spending in categories without a budget stays out of the total.

## Decision

- **A new table `budget`** (migration `0006_budget`, dropped by `0022_drop_budget`): category, the month it counts from (`YYYY-MM`) and an amount in CZK minor units. An amount counts until the category's next row. 0 ends the budget, so earlier months keep theirs. The database refuses income categories and another user's categories.
- **The month is the user's own** (ADR 0008). Rows keep the month's name, so changing its start regroups the spending and leaves the budgets.
- **Spending is in CZK at each day's rate** (ADR 0003, AC-15), from the same sums as Grafy. Amounts without any rate are left out, with a note.
- **The total covers categories with a budget.** Other spending is shown beside it, never inside. An archived category's budget stops counting; its spending goes to the others.
- **States, on exact amounts:** over is any haléř above the budget. "Rychlejší tempo" is spending more than 8 percentage points ahead of the month, the prototype's rule, but not a budget spent exactly, such as rent, as the board shows. The whole budget's chart is stricter (owner, 2026-12-24, MON-101): it turns ochre as soon as less is left than an even pace would leave, while a budget's own row keeps the 8 points.
- **Export** carries every row without a new file version; an older file imports without budgets.

## Alternatives considered

- Envelopes, where leftovers roll over: carried amounts would need their own screens and rules for overspending. The owner chose limits.
- One amount per category: simpler, but a change would rewrite past months.
- An end month on each row: two dates to keep consistent for the same history.

## Consequences

- No screen shows past months' budgets yet; the amounts are kept for one.
- Rent paid early in a month below its budget reads as "faster". Revisit if that is noise.
- Envelopes would need a new decision, but could start from these rows.
