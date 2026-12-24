# 0015. Subcategories in totals and budgets

Date: 2026-12-22  
Status: accepted; the section "Budgets" is replaced by [ADR 0021](0021-custom-budgets.md)

## Context

Since [ADR 0014](0014-subcategories.md) a category can sit under a main one, but totals and budgets counted each on its own. MON-65 adds them up. The owner decided two rules on 2026-12-22:

- A budget can be set on a main category, on its subcategories, or on both. A subcategory's budget is then a part of the main one's.
- Přehled and Grafy list main categories, and a tap opens the subcategories under one.

This extends [ADR 0009](0009-budgets.md), whose other rules stay.

## Decision

**Totals**

- **A main category's total, average and trend include its subcategories.** Sums are made in CZK at each day's rate, then shown in the chosen currency (ADR 0011), for the main category and for each part.
- **Money entered straight to a main category** has its own line, "Bez podkategorie", beside its subcategories, so the parts add up to the whole. Each shown amount is rounded on its own, so in whole crowns the parts can differ from the whole by a crown or more, the more parts the more.
- **Today's structure counts for every month.** Moving a category moves its past spending to the new main category's totals too. The total of all spending never changes.

**Budgets**

- **A main category's budget** covers all spending under it, archived subcategories included.
- **A subcategory's budget** covers its own spending. While its main category has a budget too, it is a limit inside that one and is not added to the month's total. Otherwise it counts in the total by itself.
- **Spending outside budgets** is everything no budget covers. A main category without a budget is listed there with what its subcategories' own budgets do not cover.
- **Archiving a main category** ends the counting of its subcategories' budgets as well as its own, as they are archived with it. The group's spending is then outside budgets.
- **Parts may add up to more than the main budget.** The app does not stop it.
- Storage does not change: a row per category and month, as before.

## Alternatives considered

- A budget on one level or the other, never both: moving a category could make two budgets meet, and earlier months keep their own amounts, so the rule could not hold for all of them. The owner chose both.
- Budgets on main categories only: no limit for just one part, and budgets already set on subcategories would stop counting.
- Keeping which main category a transaction had when it was entered: past totals would stay, but a corrected structure would never reach old months.

## Consequences

- Setting or ending a main category's budget changes the month's total by more than its own amount when its subcategories have budgets.
- A new report must add up through the same grouping (`mainOf` in `src/server/money/reports.ts`), never by the stored category alone.
