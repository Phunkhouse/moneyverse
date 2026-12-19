# Status

Rewritten, not appended, at every handoff and whenever the state changes materially. Under one page; history lives in Git.

Updated: 2026-12-19 by Claude Code

## Goal

The MVP in [SPEC.md](SPEC.md) (D-3) is built. Next work comes from the Vikunja queue (project Moneyverse, `MON`), the only backlog, in the order the owner sets; the redesign tasks start with MON-18 (owner decisions).

## State

- **The MVP build order is complete:** PRs #1 to #13 are merged, the last being backups.
- Deployed at https://money.david-krapka.eu. The owner has started entering real data (accounts, no transactions yet), so the risk trigger "has real users" applies.
- **Restore drill, 2026-11-28 (owner):** a `pnpm db:backup` file restored into Turso with every row through `turso db shell` (PR #14).
- **Daily cloud backups run** ([ADR 0006](decisions/0006-cloud-backups.md), PRs #15 and #16): the owner's Raspberry Pi (`ssh pi`, Node 26 in `/usr/local/bin`) runs a systemd timer at 02:30 UTC, fetches Turso's dump with a read-only token, encrypts it with the owner's public key and uploads it to R2 (`moneyverse-backups`, deleted after 30 days, Account API token for that bucket only). The Cloudflare Worker of the first version was deleted (the account has no free cron trigger left).
- **First cloud backup, 2026-12-19 (owner):** the Pi stored `moneyverse-2026-12-19T16-19.sql.enc` (15,882 bytes); downloaded and opened with `pnpm backup:decrypt`, it passed the restore check (3 migrations, all tables, no sessions). Turso accepts the read-only token for `/dump`. **"Backups with a tested restore" is met and now automatic.**
- Merged PR #17: clearer setting errors in `scripts/backup-run.ts` and runbook fixes from the setup.
- **The Vikunja queue (project Moneyverse, `MON`) is the only backlog** (MON-2, PR #18): `AGENTS.md` has its "Task queue (Vikunja)" section, Done policy `verified` (owner, 2026-12-19), and records the starter pack's `379276d`; `docs/BACKLOG.md` is removed.
- **Subfloor accepted** (MON-4, owner, 2026-12-19, [ADR 0007](decisions/0007-subfloor-ui-foundation.md)): the kit's Button, Sheet, Segmented, TextField, Select and Toast move onto Subfloor before the redesign, one PR per component type after a base PR (PR #20).
- In review (MON-39, branch `feat/subfloor-base`): Subfloor `0.30.1` installed, its `base.css` imported, the global element defaults moved into a `reset` layer named before Subfloor's, the phone's bottom bar given to Subfloor as `--sf-fixed-bottom`, Vitest set to bundle Subfloor, and the AGENTS rules with the list of old UI still to move. No component replaced; every screen measured the same before and after.
- **Vikunja set up for the owner** (MON-3, owner, 2026-12-19): subscribed to the project, email reminders on, and a reminder on a bot-created task arrived.

## Next step

**Owner:**

1. MON-38: on 2026-12-20, check the first scheduled backup ran (`journalctl -u moneyverse-backup -n 5 --no-pager` on the Pi). The timer is on (owner, 2026-12-19).
2. MON-37: the Healthchecks.io alert (runbook "Cloud backups" step 9).
3. MON-18: the redesign decisions. The Subfloor move (ADR 0007, MON-39 to MON-45) comes before the redesign work.
4. MON-6 and MON-7: the walkthrough, then H-1 and H-4.

Then the owner picks the next work from the queue.

## Blockers and open questions

- **Owner, still unconfirmed:**
  - `turso db shell moneyverse "PRAGMA foreign_keys"` prints `1`.
  - The `e2e` check is required in branch protection (optional).
- **On 2026-12-27:** check H-3's idle rule and read Vercel Hobby's limits.
- **Waiting for the owner or H-4:** O-14.
- **Open questions:** Q-1 and Q-3 to Q-10 ([SPEC](SPEC.md#planning-and-open-questions)).

## Last verified

- **Commands:**
  - `pnpm verify` passed: format:check, lint, typecheck, 175 tests and the build.
  - `pnpm e2e` passed: 39 tests, axe on every screen.
  - A temporary Playwright script (not committed) read every element's box and 20 computed styles on eight screens, the quick add sheet open and the sign-in page, at 375 and 1280 px, on production builds before and after: no difference except where Next's hidden route announcer sits among the body's elements.
- **Revision:** branch `feat/subfloor-base` from `main` at `c4434f2`, changes uncommitted at the time.
- **Working tree:** this branch's changes only.
- **Not run:** a scheduled backup run (first one 2026-12-20 at 02:30 UTC); Safari, Firefox and a real phone for this change (no component changed).
