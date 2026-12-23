# 0018. Deleting an archived account

Date: 2026-12-23  
Status: accepted

## Context

An account can only be archived: the database refuses to delete one with transactions ([ADR 0005](0005-ledger-data-model.md)). The owner wants to delete an archived account together with its history, everywhere (MON-67). A transfer belongs to two accounts, so removing it would also change the balance of an account that stays.

## Decision

The owner decided the first three points and approved the rest on 2026-12-23.

- **Only an archived account can be deleted,** and its history goes with it: expenses and income, monthly values, recurring payments from or to it, and its picture. Past net worth, spending, income and averages change with it. There is no Undo.
- **Transfers with accounts that stay are kept there,** with "Deleted account" in place of the name. Those accounts keep their balance, today and in every past month. As transfers, they never count as spending or income.
- **The user types the account's name to confirm,** after seeing how many transactions, monthly values and recurring payments go, and how many transfers stay. The server checks the name too, ignoring case.
- **A kept transfer can be deleted but not edited,** because its other side is gone. Deleting it changes the balance of the account that stays, like deleting any entry.
- **How a kept transfer is stored:** the deleted account's row stays, emptied and marked as deleted, only while such transfers point at it. It keeps its id and currency; the name, opening balance, look and settings are cleared. Without transfers the row is deleted at once, and it goes with the last of them. No screen, total or choice ever lists it.
- **A month of a recurring payment that stays** counts as skipped if the transaction that confirmed it is deleted. Otherwise a payment moved to another account would ask for its old months again.
- **Everything happens in one database transaction,** so an account is never half deleted.

## Alternatives considered

- **Removing the transfers and correcting the other account's opening balance:** nothing of the account is left, but the other account's past months change.
- **Turning the transfers into expenses and income:** needs no emptied row, but they would count as spending and need a category.
- **Letting a transfer have only one account:** cleaner to read, but SQLite can't change that rule without rebuilding the table with all transactions, which is riskier on real data.

## Consequences

- One migration, adding a "deleted" mark to accounts.
- Every query that lists accounts must leave the emptied rows out. They go through two functions in `ledger.ts`, and tests check the screens' totals and the export.
- An export holds the emptied row, without a name, so that its transfers can be imported again.
- An entry still waiting on a device for a deleted account is refused with a reason ([ADR 0012](0012-offline-entry.md)).
- Cloud backups keep the deleted data for up to 30 days ([ADR 0006](0006-cloud-backups.md)), and the owner's local backup files until they are deleted by hand.
