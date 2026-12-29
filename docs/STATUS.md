# Status

Rewritten, not appended, at every handoff and whenever the state changes materially. Under one page: no list of merged pull requests, which Git and the Vikunja queue keep. The long list up to PR #147 is in Git: `git show 9ad74f8:docs/STATUS.md`.

Updated: 2026-12-29 by Claude Code

## Goal

The MVP in [SPEC.md](SPEC.md) (D-3) and the redesign ([design](design/README.md)) are built and in use. Now: fix what the audits found and what daily use shows. Work comes from the Vikunja queue (project Moneyverse, `MON`), the only backlog, in the order the owner sets.

## State

- **Live** at https://money.david-krapka.eu; merging to `main` deploys. The owner has entered real data, so the risk trigger "has real users" applies.
- **Database:** production has every migration in the repository ([runbook](runbook.md#deploy)).
- **Backups** run every night on the owner's Raspberry Pi, with a tested restore ([runbook](runbook.md#backup-and-restore)). A failed night sends no alert yet (MON-37).
- **Audits:** those of 2026-12-26 (correctness, security, performance) are fixed, except the owner's checks in MON-140. Those of 2026-12-28 (architecture, cleanup, web quality) are fixed. No report is kept in the repository.
- **In review:** the date leaf in the lists of recurring payments (MON-103, branch `feat/payment-date-leaf`, [design](design/README.md#shapes-and-components)). No migration.

## Next step

**Owner:**

1. Review and merge the date leaf (MON-103), then look at Overview and Plan, Calendar on the phone.
2. Checks in production: MON-140, and `turso db shell moneyverse "PRAGMA foreign_keys"` prints `1` (MON-9).
3. On the iPhone (MON-151, except the first):
   - Open an amount field where a verification code was offered (MON-109).
   - Remove the app from the home screen and add it again. Look at the icon in light and dark, and at the logo while the app opens after a long pause.
   - Try quick add's category search, `rb.cz` as an account's website, and a private debt account.
4. The alert for a failed backup (MON-37).
5. The walkthrough (MON-6), then two weeks of daily logging and the investment values (MON-7: H-1, H-4).

**Then:** the owner picks the next task from the Backlog.

## Blockers and open questions

No blockers.

- **Due since 2026-12-27:** whether Vercel or Turso puts an idle project to sleep, and Vercel Hobby's limits (MON-8: H-3, [O-04](assumptions.md#open)).
- **Waiting for the owner or H-4:** [O-14](assumptions.md#open).
- **Open questions:** Q-1, Q-3, Q-6 and Q-8 to Q-10 ([SPEC](SPEC.md#planning-and-open-questions)).

## Last verified

- **Branch `feat/payment-date-leaf`** with `main` at `711e98f`: format, lint, types, 803 unit tests, and the production build passed locally. `pnpm e2e`: 413 passed, five skipped, and two WebKit tests failed while other checks ran beside it (`account-picture`, `narrow-charts`); both files then passed three times in a row. Looked at in the local app at 320, 390 and 1280 px, in light, dark and Czech; not on a real phone.
