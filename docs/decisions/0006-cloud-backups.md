# 0006. Daily encrypted backups to Cloudflare R2

Date: 2026-11-28  
Status: accepted (owner asked for automated cloud backups with about one month of retention, 2026-11-28; the owner moved the schedule from a Cloudflare Worker to a Raspberry Pi on 2026-12-19, before PR #15 merged)

## Context

The risk trigger "has real users" needs backups with a tested restore. `pnpm db:backup` (PR #13) works but depends on the owner remembering to run it on the Mac. Turso's free plan keeps 1 day of point-in-time history and cannot restore a deleted database; longer history is paid (C-1: free to run). The repository is public, so backups may not pass through GitHub Actions. The owner already uses Cloudflare for the domain's DNS.

## Decision

- The owner's **Raspberry Pi** runs the backup once a day from a **systemd timer** (02:30 UTC, `Persistent=true` so a run missed while it was off starts when it is back). The service (`ops/pi/`) runs `scripts/backup-run.ts` with plain Node as a throwaway user (`DynamicUser`), with a read-only system and no home.
- It fetches `GET /dump` from the production database with a **read-only** Turso token (documented in Turso's SQL over HTTP reference, read 2026-11-28; `.dump` format).
- It checks that the dump starts its transaction and ends with `COMMIT;`, **encrypts it with the owner's public key** (RSA-OAEP 4096 wrapping an AES-256-GCM key, WebCrypto) and uploads `moneyverse-YYYY-MM-DDTHH-MM.sql.enc` to a private **R2 bucket** (`moneyverse-backups`) through R2's S3-compatible API, with an API token limited to that bucket. The request is signed with AWS Signature Version 4 written with `node:crypto` (`src/server/backup/r2.ts`, tested against AWS's published examples), so the Pi needs no packages: only the five files listed in the runbook.
- The Pi never has the private key: someone with the Pi, its settings, the Cloudflare account or the bucket sees only ciphertext. The owner keeps the private key in a password manager and on the Mac.
- An R2 lifecycle rule deletes backups after **30 days** (owner's choice; R2 removes expired objects typically within 24 hours).
- An optional Healthchecks.io check is pinged on start, success and failure, and emails the owner when a run fails or does not happen.
- Restoring stays manual: download, `pnpm backup:decrypt` (which also strips sessions, challenges and rate limits and runs the local restore check), then `pnpm db:restore-drill` or the runbook's restore steps.
- The owner installs and updates it on the Pi by hand (runbook "Cloud backups"), never from CI.
- `pnpm db:backup` stays as the manual fallback.

## Alternatives considered

- **A Cloudflare Worker on a cron trigger** (this record's first version, 2026-11-28): no machine to keep running, but the owner's account already uses all 5 cron triggers of Workers Free (deploy failed with code 10072 on 2026-12-19). Freeing a trigger from another project or paying for Workers Paid (5 USD a month, against C-1) were the other ways to keep it.
- **GitHub Actions to an artifact or another store:** ruled out; the repository is public.
- **Vercel Cron and Vercel Blob:** Blob objects are reachable by URL, and it would add load to the Hobby project that serves the app.
- **Turso's longer point-in-time restore:** a paid plan.
- **launchd on the Mac running `pnpm db:backup`:** no new account, but only runs while the Mac is awake and keeps the backups on one machine.
- **Building the dump from queries instead of Turso's `/dump`:** more code to keep in step with the schema.
- **An S3 SDK or rclone on the Pi:** less own code, but packages or a tool to install and update on the Pi; one signed PUT is small enough to write and test.
- **Keeping the backups only on the Pi:** no Cloudflare account, but the Pi and the Mac are in the same home.

## Consequences

- The backup depends on a machine at home staying on, networked and updated. A missed day is caught up after a restart; a longer outage shows only through the Healthchecks alert, so that step is recommended.
- The Pi holds a read-only database token and an R2 key that can read, write and delete objects in that one bucket (R2 has no write-only permission). Neither can decrypt a backup. Its settings file is root-only.
- Cloudflare's free tier covers storage (R2: 10 GB-month, 1 million Class A operations a month, free egress; read 2026-11-28). No Worker and no cron trigger is used.
- Losing the private key makes every cloud backup unreadable: it is stored in the password manager, and `pnpm backup:keygen` refuses to overwrite it.
- Backups are only 30 days deep; a problem noticed later is covered by the user's export file (AC-13) and any local `pnpm db:backup` files.
- If Turso changes or removes `/dump`, the run fails loudly and the manual backup still works.
