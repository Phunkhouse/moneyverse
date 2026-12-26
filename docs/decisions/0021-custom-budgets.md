# 0021. Custom budgets that cover chosen categories

Date: 2026-12-24  
Status: accepted

## Context

A budget belonged to exactly one category ([ADR 0009](0009-budgets.md)), and a subcategory's budget could be a limit inside its main category's ([ADR 0015](0015-subcategory-totals.md)). The owner wants budgets of their own: a name, an icon, a colour, a monthly amount and any main categories and subcategories (MON-97).

The owner decided on 2026-12-24:

- There is one kind of budget. Today's budgets become custom ones.
- A category is in one budget at most, so the month's total is the sum of the budgets.
- Where a main category and its subcategory both have a budget today, the main one is lowered by the subcategory's amount, so the total stays the same. When nothing is left, the main one ends.
- A change of a budget's categories regroups past months too.
- Removing a budget deletes it with its past amounts, with Undo right after.

This replaces "a budget per category" in ADR 0009 and the section "Budgets" in ADR 0015. Monthly limits in CZK without rollover, the user's own month, the day's rates, the states and the totals of categories stay.

## Decision

**What a budget covers**

- A main category in a budget covers its own spending and all its subcategories, including ones created later, except those that are in another budget themselves.
- A subcategory in a budget covers its own spending.
- Spending that no budget covers is shown beside the total, never inside.
- Saving a budget with a category from another one moves it, and the form says so first. A budget left without categories stays, says so and counts its amount, until the user changes or deletes it.
- Archived categories stay in their budget and their spending counts there. A budget whose categories are all archived stops counting; its spending goes to the main category's budget if there is one, otherwise outside budgets.

**Storage** (migration `0020`)

- `custom_budget`: name, icon and colour.
- `custom_budget_category`: the category is the key, so the database itself refuses a second budget for it. Its keys also refuse an income category and another user's category or budget.
- `custom_budget_amount`: an amount in CZK minor units from a month on, until the next one; 0 ends it, as before.
- The old table `budget` stayed unused at first, so that the version before could run again after a rollback. Migration `0022` drops it (MON-104, 2026-12-26). Going back to a version from before `0020` now needs a backup from before `0022`.

**Converting today's budgets**, in the migration and when an older file is imported, by the same rule

- Each budget takes its category's name, icon and colour, and keeps the months its amounts count from.
- In every month where a main category and its subcategories had budgets, the main amount is lowered by theirs, to 0 at the least. If theirs add up to more than the main one, the total goes up by the difference, as their own amounts do not change.
- An archived subcategory's budget under a main category with one is left out: it does not count today, and the main one covers its spending.
- A budget that has ended keeps its past amounts but is not shown. Its categories are free: adding one to another budget takes it, and an ended budget left without categories is deleted.

**Export** writes the budgets under a new key, `customBudgets`, and keeps the file version. An older file's `budgets` are converted.

## Alternatives considered

- Two kinds of budget side by side: nothing to convert, but two ways to do one thing and the same spending in both. Offered to the owner, who chose one kind.
- A category in several budgets: more freedom, but the total would no longer be the sum of the budgets. Offered to the owner, who chose one.
- Keeping each month's categories: exact history, but more to store, and months could not be compared after a change.
- Adding the new columns to `budget` instead of new tables: its key is the category and the month, so it would have to be rebuilt, with no way back.

## Consequences

- A limit inside another budget is no longer possible. A subcategory's budget stands on its own beside the main one.
- After the conversion a main category's budget shows less than the amount the user once typed.
- Moving a subcategory under another main category also moves its spending to that one's budget, unless it is in a budget itself.
- Spending must be matched to budgets in one place on the server, never by the stored category alone.
