# 0017. Changing an account's type

Date: 2026-12-23  
Status: accepted

## Context

An account's type was fixed when it was created. The owner wants to change it later (MON-69). Within a kind only the account's group changes. Between kinds the balance is made another way ([ADR 0005](0005-ledger-data-model.md)): everyday and savings accounts add up transactions, investments use a value entered each month. The whole history is computed from the current type, so such a change could rewrite past net worth.

## Decision

The owner decided the first three points on 2026-12-23.

- **Any type can become any other.** The currency stays fixed.
- **The app asks first when today's balance would change,** showing it before and after. The server saves only the change that was shown: the form sends back the type and both balances, and if any differs by then, it asks again.
- **An account that becomes an investment keeps its past.** Its balance at each month's end, and today's for the running month, are saved as monthly values, which can be corrected later. If it has monthly values from an earlier time as an investment, those are used again instead.
- **Transactions are never deleted.** On an investment they stay in the lists and in spending, but don't change its balance.
- **Monthly values stay when an investment becomes an everyday or savings account,** unused. Only values equal to the account's own month-end balances are removed, because changing back makes them again.
- **An account with active recurring payments can't become an investment.** The app names them, to be ended or moved first. Payments into the account are fine.
- **A card's debt stays a debt.** The form shows it as a positive number, so choosing or leaving the card type turns the sign of the opening amount in the field.

## Alternatives considered

- Changes only within a kind: simpler, but savings that turned into a private loan would need a new account.
- Starting an investment from the opening balance: nothing is written, but the past net worth changes.

## Consequences

- No migration. An export can hold monthly values of an account that isn't an investment, so import accepts them.
- The type an account had earlier is not recorded; its whole history shows under the current type's group.
