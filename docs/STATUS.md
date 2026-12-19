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
- In review (MON-2, branch `docs/vikunja-queue`): the Vikunja queue becomes the only backlog. `AGENTS.md` gets a "Task queue (Vikunja)" section (Done policy `verified`, the starter pack's default) and records the pack's `379276d`; `docs/BACKLOG.md` is removed, its items being tasks MON-11 to MON-17 and MON-33 to MON-35.

## Next step

**Owner:**

1. Review and merge MON-2's PR. Choose its Done policy: `verified` (as written) or `owner` (only you mark tasks Done).
2. Vikunja steps for a new project (MON-3, from the starter pack's queue recipe), **not yet confirmed:** subscribe to the Moneyverse project (⋯ → Subscribe); for email, Settings → General → "Send me reminders for tasks via email"; MON-38's 9:00 reminder on 2026-12-20, a task the bot created, is the test.
3. MON-38: on 2026-12-20, check the first scheduled backup ran (`journalctl -u moneyverse-backup -n 5 --no-pager` on the Pi). The timer is on (owner, 2026-12-19).
4. MON-37: the Healthchecks.io alert (runbook "Cloud backups" step 9).
5. MON-4: accept or decline the Subfloor UI offer before the redesign. MON-18: the redesign decisions.
6. MON-6 and MON-7: the walkthrough, then H-1 and H-4.

Then the owner picks the next work from the queue.

## Blockers and open questions

- **Owner, still unconfirmed:**
  - `turso db shell moneyverse "PRAGMA foreign_keys"` prints `1`.
  - The `e2e` check is required in branch protection (optional).
- **On 2026-12-27:** check H-3's idle rule and read Vercel Hobby's limits.
- **Waiting for the owner or H-4:** O-14.
- **Open questions:** Q-1 and Q-3 to Q-10 ([SPEC](SPEC.md#planning-and-open-questions)).

## Last verified

- **Commands:** `pnpm verify` passed: format:check, lint, typecheck, 175 tests and the build. `git grep BACKLOG` finds only C-06's history and the discovery files, which are not edited by hand.
- **Revision:** branch `docs/vikunja-queue` from `main` at `5e4dcf3`, changes uncommitted at the time.
- **Working tree:** MON-2's changes only.
- **Earlier, still valid:** the first cloud backup, 2026-12-19 (above), with the checks recorded in PR #17.
- **Not run:** a scheduled timer run (first one 2026-12-20 at 02:30 UTC).
