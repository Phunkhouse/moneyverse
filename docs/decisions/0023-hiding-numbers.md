# 0023. Hiding numbers

Date: 2026-12-28  
Status: accepted

## Context

The owner wants to show the app to someone without showing the amounts (MON-145). Amounts are written on the server, in the browser, in messages from server actions and on the stored offline page; one missed place would give a number away.

## Decision

- A switch in Settings, "Hide numbers", writes every amount and percentage as `•••` (owner, 2026-12-28). It is always three dots, so the size of a number does not show. Signs, currencies, colours, dates and counts stay.
- Names, descriptions, account pictures and the shapes of charts and budget bars stay visible (owner's choice).
- The formatters write the dots, not the components, so a new screen hides its numbers without doing anything.
- Hiding is part of the page's version, next to its language and number format ([ADR 0016](0016-languages.md)): the proxy serves `en-hidden` instead of `en`. It reaches the server, the browser and server actions the same way.
- It belongs to the device, not the account: the cookie `mv-hide`, set by a server action for a year, because Safari forgets a script's cookie after a week. It stays after signing out.
- The offline page is stored once, so it reads the cookie itself and shows dots until it has.
- A field and the button that saves it show the real number (`exact` in `useWords()`): an entry cannot be made or corrected without it.

## Alternatives considered

- **Blurring:** the length of a number still shows, and the text stays in the page.
- **Invented numbers:** sums and charts would have to agree, and they could be mistaken for real ones.
- **A setting of the account:** showing the app on a phone would also hide the numbers on the owner's computer.
- **A value beside the version, read by each component:** easy to forget in a new one.

## Consequences

- Twice as many page versions are built.
- This is for someone looking at the screen. It is not access control: an entry opened for editing shows its amount, an export has every number, and the browser still receives amounts for charts and forms.
- Numbers must keep going through the formatters. `e2e/hide-numbers.spec.ts` opens the screens and fails on one that does not.
