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
- **In review:** every card head has the same height (branch `fix/card-heads`), without a migration.

## Next step

**Owner:**

1. Review and merge the card heads (`fix/card-heads`).
2. Checks in production: MON-140, and `turso db shell moneyverse "PRAGMA foreign_keys"` prints `1` (MON-9).
3. On the iPhone (MON-151, except the first):
   - Open an amount field where a verification code was offered (MON-109).
   - Look at the icon in light and dark. Open the app once with a connection and close it; from then on the logo should not jump while the app opens after a long pause.
   - Try quick add's category search, `rb.cz` as an account's website, and a private debt account.
4. The alert for a failed backup (MON-37).
5. The walkthrough (MON-6), then two weeks of daily logging and the investment values (MON-7: H-1, H-4).

**Then:** the owner picks the next task from the queue.

## Blockers and open questions

No blockers.

- **Due since 2026-12-27:** whether Vercel or Turso puts an idle project to sleep, and Vercel Hobby's limits (MON-8: H-3, [O-04](assumptions.md#open)).
- **Waiting for the owner or H-4:** [O-14](assumptions.md#open).
- **Open questions:** Q-1, Q-3, Q-6 and Q-8 to Q-10 ([SPEC](SPEC.md#planning-and-open-questions)).

## Last verified

- **Branch `fix/card-heads`** on `main` at `d21f1e7`: format, lint, types, 856 unit tests and the production build passed locally. In the browser suite 424 tests passed and 1 failed (`navigation.spec.ts`, "the bar stays in its place" at 375 px: it measured while the page was still loading); it then passed 12 repeats at every width.
