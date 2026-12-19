# Status

Rewritten, not appended, at every handoff and whenever the state changes materially. Under one page; history lives in Git.

Updated: 2026-12-19 by Claude Code

## Goal

Build the MVP in [SPEC.md](SPEC.md) (D-3), one PR at a time in the order under "Planning and open questions".

## State

- **The MVP build order is complete:** PRs #1 to #13 are merged, the last being backups.
- Deployed at https://money.david-krapka.eu. The owner has started entering real data (accounts, no transactions yet), so the risk trigger "has real users" applies.
- **Restore drill, 2026-11-28 (owner):** a `pnpm db:backup` file restored into Turso with every row through `turso db shell` (PR #14).
- **Daily cloud backups run** ([ADR 0006](decisions/0006-cloud-backups.md), PRs #15 and #16): the owner's Raspberry Pi (`ssh pi`, Node 26 in `/usr/local/bin`) runs a systemd timer at 02:30 UTC, fetches Turso's dump with a read-only token, encrypts it with the owner's public key and uploads it to R2 (`moneyverse-backups`, deleted after 30 days, Account API token for that bucket only). The Cloudflare Worker of the first version was deleted (the account has no free cron trigger left).
- **First cloud backup, 2026-12-19 (owner):** the Pi stored `moneyverse-2026-12-19T16-19.sql.enc` (15,882 bytes); downloaded and opened with `pnpm backup:decrypt`, it passed the restore check (3 migrations, all tables, no sessions). Turso accepts the read-only token for `/dump`. **"Backups with a tested restore" is met and now automatic.**
- In review on branch `fix/backup-setup-polish`: clearer setting errors in `scripts/backup-run.ts`, and runbook fixes from the setup (a guarded Turso command, a settings check, `tar --no-xattrs`).
- Work is tracked in the Vikunja queue (project Moneyverse, `MON`); MON-2 (making it the only backlog) is paused until this branch merges.

## Next step

**Owner:**

1. On the Pi, confirm the timer: `systemctl list-timers moneyverse-backup.timer --no-pager` shows the next run (03:30 Prague time); tomorrow, `journalctl -u moneyverse-backup -n 5 --no-pager` shows a new "Stored R2 …".
2. Optional but recommended: the Healthchecks.io alert (runbook "Cloud backups" step 9); without it a failed night shows only in the Pi's journal.
3. Do the walkthrough ([walkthrough.md](walkthrough.md)) on the phone and a computer.
4. Start H-1 (two weeks of daily logging) and H-4 (6 to 12 months of real investment values).

Then MON-2, and the owner picks new work from the Vikunja queue.

## Blockers and open questions

- **Owner, still unconfirmed:**
  - `turso db shell moneyverse "PRAGMA foreign_keys"` prints `1`.
  - The `e2e` check is required in branch protection (optional).
- **On 2026-12-27:** check H-3's idle rule and read Vercel Hobby's limits.
- **Waiting for the owner or H-4:** O-14.
- **Open questions:** Q-1 and Q-3 to Q-10 ([SPEC](SPEC.md#planning-and-open-questions)).

## Last verified

- **Commands:**
  - On the Pi (owner, 2026-12-19): the first run stored a backup in R2; on the Mac it decrypted and passed the restore check (above).
  - `scripts/backup-run.ts` with a CLI message in `TURSO_DATABASE_URL` and a URL in `R2_ACCOUNT_ID`: each failed naming the setting, never its value, exit code 1.
  - The runbook's new settings commands, run locally with stand-ins for `turso`, `ssh` and `sudo`: a logged-out CLI prints "not sent" and leaves the file as it was; a logged-in one replaces only the Turso lines, keeps the R2 lines and mode 600, and also works when the file does not exist; the check prints names and lengths only.
  - `tar --no-xattrs` on the Mac writes no `LIBARCHIVE.xattr` headers.
  - `pnpm verify` passed: format:check, lint, typecheck, 175 tests and the build.
- **Revision:** branch `fix/backup-setup-polish` from `main` at `9038b93`, changes uncommitted at the time.
- **Working tree:** this branch's changes only.
- **Not run:** a scheduled timer run (first one tonight at 02:30 UTC).
