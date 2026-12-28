# 0012. Entry without a connection

Date: 2026-12-22  
Status: accepted

## Context

R-5 asks to log entries without a connection and send them later (MON-14). The owner decided on 2026-12-22, answering Q-7:

- the app must open without a signal and offer quick add, not only survive a connection that drops while it is open,
- the phone keeps no balances and no history,
- signing out with unsent entries warns first, and always clears what the app stored.

What it builds on:

- Quick add already gives every entry its id on the device, and `createTransaction` answers a repeated id with the entry it saved, so sending twice cannot record twice.
- There is no service worker yet: an app opened offline shows the browser's error page.
- iOS has no Background Sync ([caniuse](https://caniuse.com/background-sync), read 2026-12-22), so nothing can be sent while the app is closed.
- Safari deletes a site's stored data after seven days of use without a visit. WebKit says home screen apps are treated separately; the sources are from 2020 to 2022, so this is an **assumption** to check on the owner's phone.

## Decision

### What works offline

- New expenses, incomes and transfers, with the day they were made. Waiting entries can be changed or deleted.
- Not offline: changing or deleting entries already saved, new categories, budgets, investment values, confirming recurring payments, and any other screen.

### On the device

- One IndexedDB database with two things: the **waiting entries**, and what quick add needs, namely the names, ids, icons, colours, types and currencies of the active accounts and categories, their recent order, and the user's id. Since MON-113 also past descriptions, each with its last category and the day it was last used, at most 300 for expenses and 300 for incomes. No amounts, balances or totals.
- Waiting entries carry their user's id. They are shown and sent only for that user, and the server checks that it matches the session.
- Not encrypted: a key kept beside the data would add nothing. The phone's lock protects it, as it does the signed-in session.
- `navigator.storage.persist()` is asked for, where the browser has it.
- Signing out clears it all. It asks first when entries wait, and also when the storage cannot be read, because then there may be some (MON-88).

### Sending

- Every new entry is stored on the device first, then sent, and removed only when the server has confirmed it. If there is no answer within a few seconds, it counts as waiting, and the sheet closes with "Uloženo v telefonu".
- Waiting entries are sent when the app opens, returns to the front or gets its connection back, oldest first, one at a time, by one tab only (Web Locks).
- **Exactly once:** the id is the entry's identity from the start. An entry changed after a first try may already be on the server, so it is sent as "make it like this": created, or updated if the server has it. A deleted one is sent as a deletion, and one that is not there is fine. Both rules live in `src/server/money/` with tests.
- The server applies every check it applies online. An entry it refuses, such as one on an account archived meanwhile, stays on the device with the reason, to change or delete. It never blocks the others and is never dropped silently.
- Without a valid session nothing is sent or lost: the app asks to sign in, then sends.

### On the screen

- The banner from the [states board](../design/mockups/03-states.html) while offline, with the number of entries waiting.
- Waiting entries are listed apart, marked "Čeká na odeslání". They are **not in balances, totals or budgets** until sent, because those are computed on the server only (ADR 0003).

### The service worker

- Written by hand, small, at `/sw.js`. It has two jobs, the second since 2026-12-28. When a page cannot be loaded, it serves `/offline`, a stored page with quick add and the waiting list, and that page's scripts, styles and fonts. A page that gets no answer for 10 seconds counts as one that cannot be loaded.
- **While the app opens** (owner, 2026-12-28, "Ripple"): if no window of the app is open and the server has not answered within half a second, it serves `/opening.html`, the logo with a rippling circle, in the place where iOS shows the still launch image. The page asked for goes on loading; when it has come, the worker says so and the logo's page loads the address again to get it. So the server is asked once, a quick answer is shown as before, and `/offline` still comes after 10 seconds. The page that has come waits in the worker's memory for at most five seconds and is never stored.
- The logo's page must not load the address before the worker answers: WebKit stops drawing a page that is being left, and the circle stood still (iOS 27 simulator).
- It **never stores a page or an answer with a user's data**. `/offline` holds none; it reads the names from the device. `/opening.html` has only the logo. All three addresses are open without signing in.
- Every deployment brings a new version, which replaces the old files **once every window of the app is closed** (changed on 2026-12-23, MON-77; it used to take over at once). While a version takes over, the browser holds back every page, and the 10-second limit does not apply yet: if the browser's storage hung just then, pages never loaded, and without a hang Chromium often lost about a second and WebKit now and then dropped the page. Taking over is also cut off after one second. Until the app is closed, the offline page stays that of the last version. To switch it off, a version that removes itself is deployed; the runbook gets the steps.

### Order of work

1. **Queue:** entries stored on the device, sending, the banner, the waiting list and the sign-out warning. Useful by itself when a connection drops.
2. **Opening offline:** the service worker and `/offline`.

One pull request each. No database migration is expected.

## Alternatives considered

- **Next's `experimental.useOffline`:** keeps a save pending and retries it, but only in memory. Closing the app would lose the entry, and the app still would not open offline.
- **Serwist** (named in the discovery's tech plan): a full caching toolkit, for one fallback page. It is a dependency to keep up with Next, and its usual setup caches pages, which must not happen here.
- **Only when the app is already open:** much smaller, but leaves the common case, opening the app with no signal.
- **Balances and history offline:** needs a copy of the financial data on the phone and a way to keep it right.

## Consequences

- Logging works underground and abroad. Entries reach other devices only after the app has been open with a connection.
- Until then they exist only on that phone: losing it, or deleting the app or its data, loses them.
- Account and category names, past descriptions with their last day, and the amounts and notes of waiting entries, are readable to someone who gets into the unlocked phone.
- A faulty service worker outlives a rollback, so its changes need the end-to-end tests and care.
- The owner checks on their own phone, in airplane mode: open, log, close, reconnect, open again.
- Revisit when shared ledgers arrive (R-20), or if entries get lost on iOS.
