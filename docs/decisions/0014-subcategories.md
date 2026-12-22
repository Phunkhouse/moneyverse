# 0014. Categories with one level of subcategories

Date: 2026-12-22  
Status: accepted

## Context

Categories are one flat list, with each name used once among expenses and once among income (R-4, [ADR 0005](0005-ledger-data-model.md)). The owner wants a category to sit under a main one, one level deep (MON-64), and decided four rules on 2026-12-22:

- Quick add keeps one list, the most used first, with main categories and subcategories together.
- A transaction can go straight to a main category that has subcategories.
- Archiving a main category archives its subcategories too, after a question.
- The same name can be used under different main categories, but not twice under one.

Transactions, budgets and recurring payments point at the category table, and production holds real data, so a migration that rebuilds that table is a risk.

## Decision

**Data**

- **A new column `category.parent_id`** (migration `0011`), empty for a main category. Every existing category stays a main one. The column is added in place, without rebuilding the table, and two indexes replace the one for unique names.
- **The database refuses** an unknown main category and a name repeated under the same main one, or among the main ones.
- **The ledger refuses** the rest, in one database transaction with the write, so two changes at once cannot get past it: a main category of another user, of the other kind, archived, or itself a subcategory; and moving a category that has subcategories under another.
- **Archiving is stored on the main category only.** A subcategory counts as archived when it or its main category is. Restoring the main one therefore brings back exactly the subcategories that were in use before. One of them cannot be restored alone while its main category is archived.
- **Moving** a category changes only where it belongs. Its transactions, budgets and recurring payments stay with it, past months included.
- **Export** carries the main category's id without a new file version. Older files import as main categories.

**Screens**

- **Kategorie:** subcategories are indented under their main category. The add and edit sheets get "Patří pod", with "Žádnou, je hlavní" as the default. A new subcategory starts with its main category's icon.
- **Quick add:** the six chips mix both levels. "Další…" groups all of them under their main categories. A new category made there can also be put under a main one.
- **Names:** where a subcategory stands alone, such as in the transaction list, it reads "Jídlo · Ostatní". Under its main category it reads "Ostatní". A quick chip shows the short name, and the long one only when two of the chips shown would look the same.
- **Recurring payments and entries waiting offline** use the same names and choices.

Until MON-65, budgets, Přehled and Grafy count each category on its own, as today: spending in "Jídlo · Restaurace" is not yet part of "Jídlo".

## Alternatives considered

- Choosing the main category first, then the subcategory: tidier with many categories, but one more tap (AC-1). The owner chose one list.
- A key in the database that also checks the user and the kind, as for transactions: SQLite can add it only by rebuilding the table that everything points at.
- Database triggers for the same rules: they would have to survive every backup and restore path (ADR 0006), for rules the ledger already checks.
- Marking each subcategory as archived with its main one: restoring would need to remember which ones were archived before.
- Any depth, or tags: more than the owner asked for, and harder to total.

## Consequences

- Code that writes categories must go through the ledger functions, as it already must for `name_key`.
- Every place that asks whether a category is archived must use the ledger's answer, not the stored column.
- Moving a category will change past totals of both main categories once MON-65 adds them up. MON-65 also decides where budgets can be set.
- A second level would need a new decision.
