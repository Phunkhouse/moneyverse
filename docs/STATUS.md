# Status

Rewritten, not appended, at every handoff and whenever the state changes materially. Under one page; history lives in Git.

Updated: 2026-12-19 by Claude Code

## Goal

Build the MVP in [SPEC.md](SPEC.md) (D-3), one PR at a time in the order under "Planning and open questions".

## State

- **The MVP build order is complete:** PRs #1 to #13 are merged, the last being backups.
- Deployed at https://money.david-krapka.eu. Production holds no financial data yet.
- **Backups:** the first production backup was taken on 2026-11-28 with `pnpm db:backup`; it passed the local restore check.
- **Restore drill, 2026-11-28 (owner):** the backup restored into Turso with every row, loaded through `turso db shell`. `turso db create --from-dump` had lost the user and passkey rows, so it is not used. **The risk trigger's "backups with a tested restore" is met.**
- Merged PR #14: `pnpm db:restore-drill`, restore through the Turso shell.
- In review (PR #15, branch `feat/cloud-backup`, [ADR 0006](decisions/0006-cloud-backups.md)): the owner's Raspberry Pi backs up production daily to R2 with a systemd timer, encrypted with the owner's public key, kept 30 days; `pnpm backup:keygen` and `pnpm backup:decrypt`. **Changed on 2026-12-19:** the first version used a Cloudflare Worker, but the account has no free cron trigger left (Workers Free allows 5). The owner chose the Pi.
- Owner setup so far: R2 enabled, Wrangler signed in, the bucket exists, the key pair is in `~/Documents/moneyverse-backups`. The Worker `moneyverse-backup` was uploaded without a schedule (it has no URL and never runs) and is to be deleted.
- Work is tracked in the Vikunja queue (project Moneyverse, `MON`); MON-2 (making it the only backlog) is paused until PR #15 merges.

## Next step

**Owner:**
1. Delete the unused Worker: `wrangler delete moneyverse-backup` (its secrets go with it).
2. After PR #15 is merged: runbook "Cloud backups" steps 5–11 (R2 API token, Node on the Pi, copy the code, settings, optional Healthchecks alert, timer, first run), then check that file with `pnpm backup:decrypt`. Until then, weekly `pnpm db:backup`.
3. Do the walkthrough ([walkthrough.md](walkthrough.md)) on the phone and a computer.
4. Start H-1 (two weeks of daily logging) and H-4 (6 to 12 months of real investment values). Real entries can start now.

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
  - `pnpm verify` passed: format:check, lint, typecheck, 175 tests and the build, including the backup run, envelope and R2 tests. The S3 signing matches both of AWS's published Signature Version 4 examples.
  - `scripts/backup-run.ts --to-dir`, run from a bare copy of only the five files the Pi gets (no `node_modules`), against a local stand-in for Turso: stored an encrypted file (mode 600) that the private key opened back to the same dump; a wrong token failed with "Turso answered 401", missing R2 settings were named without values, exit code 1.
  - The R2 upload through Node's own `fetch` against a local stand-in: PUT with the full body (5,000 bytes), metadata and the signed headers.
  - Earlier (2026-11-28, still valid): a real dump of the local development database (invented data), encrypted the same way, opened with `pnpm backup:decrypt`: no session rows, restore check passed.
- **Revision:** branch `feat/cloud-backup` at `9c0e9e2`, with the Pi changes uncommitted at the time.
- **Working tree:** the PR #15 changes only.
- **Result:** passed.
- **Not run:**
  - Anything on the Pi: Node 26 from NodeSource, the systemd units, a timer run.
  - A real upload to R2 and `GET /dump` against Turso with a read-only token (the first run in step 11 checks both).
  - The owner's setup.
