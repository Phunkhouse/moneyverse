# Status

Rewritten, not appended, at every handoff and whenever the state changes materially. Under one page: no list of merged pull requests, which Git and the Vikunja queue keep. The long list up to PR #147 is in Git: `git show 9ad74f8:docs/STATUS.md`.

Updated: 2026-12-28 by Claude Code

## Goal

The MVP in [SPEC.md](SPEC.md) (D-3) and the redesign ([design](design/README.md)) are built and in use. Now: fix what the audits found and what daily use shows. Work comes from the Vikunja queue (project Moneyverse, `MON`), the only backlog, in the order the owner sets.

## State

- **Live** at https://money.david-krapka.eu; merging to `main` deploys. The owner has entered real data, so the risk trigger "has real users" applies.
- **Database:** production has every migration in the repository ([runbook](runbook.md#deploy)).
- **Backups** run every night on the owner's Raspberry Pi, with a tested restore ([runbook](runbook.md#backup-and-restore)). A failed night sends no alert yet (MON-37).
- **Audits:** those of 2026-12-26 (correctness, security, performance) are fixed, except the owner's checks in MON-140. Of those of 2026-12-28 (architecture, cleanup, web quality), MON-150 is left. No report is kept in the repository.
- **In review:** Overview's card for a month with budgets is titled "<Month> budget" (related to MON-106, branch `fix/overview-budget-title`). No migration.

## Next step

**Owner:**

1. Review and merge the title change (branch `fix/overview-budget-title`).
2. Checks in production: MON-140, and `turso db shell moneyverse "PRAGMA foreign_keys"` prints `1` (MON-9).
3. On the iPhone:
   - Open an amount field where a verification code was offered (MON-109).
   - Remove the app from the home screen and add it again. Look at the icon in light and dark, and at the logo while the app opens after a long pause.
   - Try quick add's category search, `rb.cz` as an account's website, and a private debt account.
4. The alert for a failed backup (MON-37).
5. The walkthrough (MON-6), then two weeks of daily logging and the investment values (MON-7: H-1, H-4).

**Then:** the owner picks the next task from the Backlog.

## Blockers and open questions

No blockers.

- **Due since 2026-12-27:** whether Vercel or Turso puts an idle project to sleep, and Vercel Hobby's limits (H-3, [O-04](assumptions.md#open)).
- **Waiting for the owner or H-4:** [O-14](assumptions.md#open).
- **Open questions:** Q-1, Q-3, Q-6 and Q-8 to Q-10 ([SPEC](SPEC.md#planning-and-open-questions)).

## Last verified

- **Code:** `main` at `9ad74f8`. Format, lint, types, 793 unit tests, the production build and `pnpm e2e` (413 passed, five skipped) passed locally on the same code, and CI passed on PR #147.
- **In review:** `fix/overview-budget-title`, on `main` at `ddac371`: `pnpm verify` (793 unit tests) and `pnpm e2e budgets card-heads your-month --project=phone` (7 passed) passed locally. The full end-to-end suite was not run locally; CI runs it.
