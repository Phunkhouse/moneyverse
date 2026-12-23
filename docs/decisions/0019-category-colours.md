# 0019. Category colours, chosen or taken from the main category

Date: 2026-12-23  
Status: accepted

## Context

A category's colour came with its icon and could not be chosen. The owner wants a colour for each category and subcategory, and subcategories that can take their main category's (MON-74). They decided on 2026-12-23: main categories keep today's colour until changed, existing subcategories keep theirs, and a new subcategory starts with its main category's.

## Decision

- **A new column `category.color`** (migration `0017`), added in place and empty unless a colour was chosen. The set is the accounts' 12 (`COLORS`), checked by the ledger.
- **Empty means it follows:** a subcategory shows its main category's colour, a main category its icon's (`ICON_COLORS`). `categoryColor()` in `types.ts` is the only place that works this out, and `listCategories()` returns the result, so a change or a move shows everywhere at once.
- **The migration** writes today's colour into existing subcategories, as an empty one would now follow. Main categories stay empty and look the same.
- **Moving** a category leaves a chosen colour alone. One that follows takes the new main category's, or its icon's once it is a main one.
- **Export** always writes `color`, with null for one that follows, and keeps the file version. A subcategory in a file without the field is from before colours and gets its icon's colour, as it had.
- **In the forms,** a subcategory has a switch "Same colour as …" above the colours. Choosing a colour turns it off.
- **Same colours side by side** are told apart by name and icon, which every list shows.

## Alternatives considered

- Copying the main category's colour when a subcategory is created: no rule to work out, but a later change would not reach it, which the owner asked for.
- A second column for "follows": a clearer row, but two values that could contradict each other.
- Letting all existing subcategories follow at once: offered to the owner, who chose to keep today's look.

## Consequences

- Screens must use the colour `listCategories()` returns, never the stored column.
- A new icon needs its colour in `ICON_COLORS`; changing one there also changes main categories that never chose a colour.
