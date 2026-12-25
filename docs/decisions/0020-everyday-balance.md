# 0020. The everyday balance and which accounts count in it

Date: 2026-12-23  
Status: accepted

## Context

Net worth was Overview's key figure, but investments and pensions move it more than daily life does. The owner wants the money for daily life first: the current account and savings used as everyday money, less the credit card's debt (MON-78). An account's group follows from its type, so no savings account could count. The owner decided on 2026-12-23: current accounts and credit cards count at first, any savings account can be added in its form, and one that counts stays under Savings everywhere else.

## Decision

- **A new column `money_account.everyday`** (migration `0018`), added in place. Empty means it follows the type: current accounts and credit cards count, savings do not. A choice is stored only when it differs from the type.
- **`isEveryday()` in `types.ts`** is the only place that works this out. Accounts tracked by monthly values (investments, pensions) never count, whatever is stored, and their form has no switch.
- **Only Overview uses it.** The groups on Accounts, the split of net worth, Charts and past months stay by type.
- **By day** (owner, 2026-12-25, MON-110): the balance's line has the last 14 days, worked back from today's balances by the entries since. Every day is converted at today's rate, so an exchange rate alone never moves it; the last day is the total shown. Everyday and Savings on Accounts are drawn the same way for 30 days (MON-114).
- **The sum** is made on the server by net worth's own rules (`everyday.ts` on `computeNetWorth`): balances are signed, so a debt lowers it; currencies are converted to CZK, then once to the currency shown (ADR 0003, ADR 0011); an account without a known rate is left out, and the screen says so.
- **Archived accounts never count**, also when net worth includes them (MON-68). Neither does an account that opens later.
- **Export** writes `everyday` only when it was chosen, and keeps the file version.

## Alternatives considered

- Letting the choice move the account to the Everyday group: one meaning everywhere, but it would change past charts and shares. Offered to the owner, who chose to keep the groups.
- A column that is always filled: simpler to read, but a changed type (ADR 0017) would keep the old type's answer.

## Consequences

- The Everyday group's total on Accounts can differ from Overview's everyday balance.
- A new account type has to say whether it counts, through its group and `VALUE_TRACKED`.
