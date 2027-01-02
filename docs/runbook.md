# Runbook

How this project is deployed and operated. Only verified commands; anything not yet tried is marked **unverified**.

## Environments

- **Local:** `pnpm dev` with `.env.local` (copy `.env.example`; set `BETTER_AUTH_SECRET` to the output of `openssl rand -base64 32`). The database is the file `.data/dev.db`, built with invented data by `pnpm dev` or `pnpm db:reset`; sign in at `/sign-in/demo` ([seeds/README.md](../seeds/README.md)). Verified 2026-12-21.
- **Production:** https://money.david-krapka.eu on Vercel Hobby (region `fra1`), with the Turso database `moneyverse` on the free plan. First deployed 2026-11-27 by the owner. Vercel deploys only `main` and branches named `preview/…` (`vercel.json`); commits that change only `docs/` or Markdown files skip the build.

## First deploy (done 2026-11-27)

Done once by the owner; kept here for a rebuild or a move. Steps 2, 3, 5 and 7 were verified on 2026-11-27; the dashboard steps are as the owner did them, not re-checked by an agent. Choose the domain before step 5: passkeys are bound to it, and changing it later means new invites for everyone ([ADR 0004](decisions/0004-invite-only-passkey-sign-in.md)).

1. **Turso CLI.** `brew install tursodatabase/tap/turso` needs Homebrew tap trust; both taps belong to Turso's GitHub organizations (checked 2026-11-27). Trust only the two formulas, then install:

   ```sh
   brew trust --formula libsql/sqld/sqld && brew trust --formula tursodatabase/tap/turso && brew install tursodatabase/tap/turso
   turso auth login
   ```

2. **Database**, in a region near Frankfurt (`turso db locations` lists them):

   ```sh
   turso db create moneyverse --location <location-id>
   ```

3. **Production values in one terminal**, never printed or in history. Keep this terminal open until step 7; a new `BETTER_AUTH_SECRET` after step 4 would not match Vercel's (if lost, copy it back from Vercel's environment variables).

   ```sh
   nvm use
   export DATABASE_URL="$(turso db show moneyverse --url)" DATABASE_AUTH_TOKEN="$(turso db tokens create moneyverse)"
   export BETTER_AUTH_SECRET="$(openssl rand -base64 32)" BETTER_AUTH_URL="https://money.david-krapka.eu"
   ```

4. **Migrate:** `pnpm db:migrate:prod`. In any terminal where the Turso CLI is logged in, it asks the CLI for the database URL and a token valid for one day (the CLI's shortest), so step 3's variables are not needed for this step; if both are set in the terminal, it uses them instead. It prints `Migrating PRODUCTION database: moneyverse-….turso.io` and ends with `✓ N migrations applied; all … tables present.` (Since 2026-11-28. Before that, plain `pnpm db:migrate` silently migrated the local file when the variables were missing: on the first deploy, and again for PRs #5 and #6, which broke every screen after PR #7.)
5. **Vercel:** import `Phunkhouse/moneyverse` (framework Next.js). Settings → Environment Variables, **Production** only: `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (copy each with `echo "$NAME"`, then clear the terminal). Settings → Domains: add the domain and create the CNAME record Vercel shows at the domain's DNS provider (with Cloudflare: DNS only, not proxied). Redeploy after setting the variables.
6. **Check:** the site redirects to `/sign-in` and responses carry the security headers from `next.config.ts`, and `content-security-policy` with a nonce ([ADR 0022](decisions/0022-content-security-policy.md)).
7. **Invite yourself** in the same terminal, open the link on the device that should hold the passkey, create it, and check you land signed in:

   ```sh
   pnpm invite:create --email <you> --name "<name>"
   ```

   On 2026-11-27 the passkey was created on the owner's Mac, and signing in also worked on the phone.
8. `unset DATABASE_URL DATABASE_AUTH_TOKEN BETTER_AUTH_SECRET BETTER_AUTH_URL`

## Deploy

Merging to `main` deploys to production automatically. If the PR adds a file in `drizzle/`, migrate production **before** merging; the PR says so in an `IMPORTANT` block. In a terminal with the Turso CLI logged in, one at a time, stopping if one fails:

1. `git switch main && git pull`, then `pnpm db:backup`. The backup must be made from `main`: its check compares the file with the code's migrations, and the PR's branch already has one more than production.
2. `git switch <the PR's branch>`, then `pnpm db:migrate:prod`. Check that it ends with all tables present.

**Production has every migration up to `0025_automatic_confirmation`** (owner, 2027-01-02). Update this line after each `pnpm db:migrate:prod`.

Check a deploy by opening the site and signing in. An iPhone keeps the icon and launch image from when the app was added to its home screen, so after a change to them remove the app and add it again.

## Versions

- **What it is:** a number, the commit the running build was made from and the day it was built, such as `Version 0.1.150 · 87c2868 · 28 December 2026`, as in Systerna (owner, 2026-12-28). The number is the major and minor version in `package.json`, then the merged pull request's number, so `0.1.150` is pull request 150. There are no Git tags: every merge deploys, so the commit names the release.
- **Where it is shown:** the last line of Settings, which links to the commit on GitHub. A build that does not know its commit, such as a local one, shows only `0.1` and the day.
- **Where it is set:** the last part sets itself; the owner changes the major or minor in `package.json` for a big step. `next.config.ts` reads the commit from Vercel's `VERCEL_GIT_COMMIT_SHA` and `VERCEL_GIT_COMMIT_MESSAGE`, which need the project's system environment variables to be exposed.
- **When it changes:** with every deployment from a new commit. The number can be lower than the one before when an older pull request is merged later; the day tells which build is newer. After a rollback the line shows the version that was promoted.
- **Is a phone up to date?** Compare the line with the last commit on `main`. If it is older, close the app fully and open it again.

## Exchange rates

- **Daily:** Vercel Cron calls `/api/cron/rates` once a day at 15:00 UTC (Hobby runs it somewhere in that hour; `vercel.json`). It needs `CRON_SECRET` in Vercel's Production environment variables; without it the route answers 503 and conversions after the last checked day are marked estimated. Check a run in the Vercel project's Cron Jobs or logs. A run fetches at most the latest seven days without a rate, so after a longer outage the following runs fill the rest; for a gap of weeks, the backfill below is quicker.
- **History:** `pnpm rates:backfill --year 2025 --year 2026` loads whole years from ČNB. Safe to repeat. Against production, the owner runs it with `DATABASE_URL` and `DATABASE_AUTH_TOKEN` set as in step 3 of the first deploy. Verified locally 2026-11-27 (sync of the current week against the live ČNB API); the backfill against ČNB itself is unverified.

## Roll back

In Vercel, promote the previous production deployment (Deployments → ⋯ → Promote to Production). Unverified. A rollback does not undo a database migration: migrations must stay compatible with the previous release, or the rollback needs a new migration. Do not promote a deployment from before PR #96 (custom budgets): it reads the table `budget`, which migration `0022` dropped, so it also needs a backup from before that.

The service worker below survives a rollback: a phone keeps the offline page it last stored until a page from a deployment with `public/sw.js` replaces it.

## Offline page

`public/sw.js` shows `/offline` when a page cannot be loaded, and `/opening.html` while a slow server is awaited ([ADR 0012](decisions/0012-offline-entry.md)). Each deployment brings a new one, and so does a change of language: it is stored when the app is opened with a connection and takes over once every window of the app is closed. If it misbehaves, switch it off by deploying this as the whole of `public/sw.js`; phones pick it up when they next open the app. **Unverified.** Entries waiting on a phone are not touched.

```js
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.map((name) => caches.delete(name))))
      .then(() => self.registration.unregister()),
  )
})
```

## Invites and lost passkeys

- New user: `pnpm invite:create --email <email> --name <name>`.
- New device or lost passkey: `pnpm invite:create --email <email> --existing`.
- Links are single use and valid for 24 hours. The script prints the link once; send it over a private channel. Against production, only the owner runs it, with the variables set as in step 3 of the first deploy. A second passkey for the same account: `--existing`.
- The device has to check who holds it: a fingerprint, face, PIN or its password. Someone whose passkey does not (a security key without a PIN) sets a PIN on the key, or gets an `--existing` invite and makes a passkey on another device.

## A lost or stolen device

With another device that is signed in: Settings, Devices and passkeys. Sign the lost device out, then remove its passkey. Both are needed: an ended session can be started again with the passkey, and a removed passkey does not end a session. If a password manager shares the passkey, also remove the device in that manager.

Without one, the owner does it in the database (a terminal with the Turso CLI logged in; put the user's email in place of `<email>`):

1. End every session: `turso db shell moneyverse "delete from session where user_id = (select id from user where email = '<email>')"`.
2. See the passkeys: `turso db shell moneyverse "select id, name, aaguid, datetime(created_at / 1000, 'unixepoch') as added from passkey where user_id = (select id from user where email = '<email>')"`.
3. Remove the lost one: `turso db shell moneyverse "delete from passkey where id = '<id>'"`. If you cannot tell which it is, remove them all.
4. Give the user a new way in: `pnpm invite:create --email <email> --existing`.

The next request from the lost device then goes to sign-in. Its browser may still hold account and category names, past descriptions and unsent entries, stored for offline entry ([ADR 0012](decisions/0012-offline-entry.md)); only signing out on the device itself, or erasing it (Find My iPhone, for example), clears them. The steps in the app are tested (`e2e/devices.spec.ts`); the four commands are **unverified** against Turso.

## Secrets

Names only; never values. None is ever committed or printed in CI.

| Name | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Vercel (Production), owner's shell for migrations and invites | Turso database URL |
| `DATABASE_AUTH_TOKEN` | same | Turso auth token |
| `BETTER_AUTH_SECRET` | Vercel (Production), owner's shell for invites | Signs cookies and hashes; changing it signs everyone out |
| `BETTER_AUTH_URL` | Vercel (Production), owner's shell for invites | The app's origin; also the passkey relying party |
| `CRON_SECRET` | Vercel (Production) | Authorizes Vercel Cron on `/api/cron/rates`; letters and digits, e.g. `openssl rand -hex 24` |
| `CLAUDE_CODE_OAUTH_TOKEN` | GitHub Actions repository secret | `@claude review`; set 2026-11-26 |

Production values set in Vercel on 2026-11-27. The first deploy may have created more than one Turso token (a shell was closed and the values set again). To revoke them all, invalidate the database's tokens in Turso (CLI `turso db tokens invalidate moneyverse`, unverified), then put a new token in Vercel and redeploy.

## Backup and restore

Required before the first real money entry (risk trigger "has real users"). Turso's free plan keeps only 1 day of point-in-time history and cannot restore a deleted database, so it is not a backup on its own. Backups never go through GitHub (the repository is public) and never into this repository.

**Back up** (owner, on the Mac with the Turso CLI logged in):

```sh
pnpm db:backup
```

- It dumps the production database with `turso db shell moneyverse .dump` and leaves out live sessions, WebAuthn challenges and rate-limit counters (`TRANSIENT_TABLES` in `src/server/db/backup.ts`). The file holds no sign-in tokens, but it holds all financial data.
- With the CLI logged out it saves nothing and says to run `turso auth login`; so do `pnpm db:migrate:prod` and `pnpm db:restore-drill` (MON-130).
- It saves `moneyverse-YYYY-MM-DDTHH-MM.sql` (readable by you only) to `$MONEYVERSE_BACKUP_DIR` or `~/Documents/moneyverse-backups`, and refuses a folder inside the repository.
- It then **restores the file into a throwaway local database** and checks that every table exists and the migrations match the code. Only a file that passes counts as a backup; it prints row counts, never contents.
- **When:** weekly while the app is in use, and before every `pnpm db:migrate:prod`. Always on `main` (see [Deploy](#deploy)).
- **Where:** keep the folder on the Mac's encrypted disk (FileVault on), and a second copy somewhere off the Mac that is encrypted, such as an encrypted disk image on an external drive or in your own cloud storage. Keep at least the last 4 weekly files. (Proposal; the owner chooses the second place.)

**Cloud backups** ([ADR 0006](decisions/0006-cloud-backups.md)): the owner's Raspberry Pi backs up production every day at 02:30 UTC to the private R2 bucket `moneyverse-backups`, encrypted with your public key; R2 deletes them after 30 days. A systemd timer runs `scripts/backup-run.ts`, which needs only Node. The manual `pnpm db:backup` above stays as a fallback.

*Setup, once.* Steps 1–5 on the Mac, in the repository root (`wrangler` is the global install, 4.162.0). Replace `<pi>` with the Pi's SSH name.

1. Cloudflare dashboard: open R2 and enable it (it may ask for a payment method even for the free tier).
2. `wrangler login`, then `wrangler r2 bucket create moneyverse-backups`.
3. `wrangler r2 bucket lifecycle add moneyverse-backups expire-30-days --expire-days 30`, then `wrangler r2 bucket lifecycle list moneyverse-backups` shows the rule.
4. `pnpm backup:keygen`. It writes the private key to `~/Documents/moneyverse-backups/backup-private-key.jwk`. **Copy that file's contents into your password manager now**; without it no cloud backup can be opened.
5. Cloudflare dashboard → R2 → Manage API tokens → **Create Account API token** (it belongs to the account, not your login; name it e.g. `moneyverse-backup-pi`, TTL forever, no IP filter): permission **Object Read & Write**, applied to the bucket `moneyverse-backups` only. Keep the page open: it shows the Access Key ID and the Secret Access Key once, and your account ID. (R2 has no write-only permission, so the Pi's key could also read or delete backups; it can never decrypt them.)
6. On the Pi (64-bit Raspberry Pi OS, any Pi 3, 4 or 5), Node 26 must be in `/usr/local/bin` or `/usr/bin`, not under a home folder (the service cannot see `/home`):
   - `command -v node` and `readlink -f "$(command -v node)"` show where it is, and `node --version` prints `v26…`. The owner's Pi already has it in `/usr/local/bin` (2026-12-19).
   - Otherwise install it from NodeSource: `curl -fsSL https://deb.nodesource.com/setup_26.x | sudo -E bash -` then `sudo apt-get install -y nodejs` (**unverified** on the Pi).
   - Keep the Pi updated (`sudo apt-get install unattended-upgrades`) and reachable only over SSH with a key.
7. Copy the code to the Pi (also after any change to these files): `COPYFILE_DISABLE=1 tar --no-xattrs -cf - package.json scripts/backup-run.ts src/server/backup/envelope.ts src/server/backup/r2.ts src/server/backup/run.ts | ssh <pi> 'sudo mkdir -p /opt/moneyverse && sudo tar -xf - -C /opt/moneyverse --no-same-owner'`
8. The public key and the settings. Nothing is shown on screen:
   - `ssh <pi> 'sudo install -d -m 755 /etc/moneyverse-backup && sudo sh -c "cat > /etc/moneyverse-backup/backup-public-key.jwk"' < ~/Documents/moneyverse-backups/backup-public-key.jwk` (the public key, readable by the service)
   - `turso auth whoami` must print your Turso username; otherwise `turso auth login` first. (On 2026-12-19 a logged-out CLI printed its message instead of the values, and the first version of the next command wrote that message into the settings.)
   - `url=$(turso db show moneyverse --http-url) && tok=$(turso db tokens create moneyverse --read-only) && [[ $url == https://* && ${#tok} -gt 100 ]] && printf 'TURSO_DATABASE_URL=%s\nTURSO_READ_TOKEN=%s\nBACKUP_PUBLIC_KEY_FILE=/etc/moneyverse-backup/backup-public-key.jwk\n' "$url" "$tok" | ssh <pi> 'sudo sh -c "umask 077; { grep -v -e ^TURSO_ -e ^BACKUP_PUBLIC_KEY_FILE= /etc/moneyverse-backup/env 2>/dev/null; cat; } > /etc/moneyverse-backup/env.new && mv /etc/moneyverse-backup/env.new /etc/moneyverse-backup/env"' && echo sent || echo "not sent"; unset url tok` must print `sent`. It replaces only these three lines, so it also renews the Turso token later. The token is read-only; it cannot change the database.
   - `ssh -t <pi> sudo nano /etc/moneyverse-backup/env` and add the R2 values from step 5, one per line: `R2_ACCOUNT_ID=…` (the 32 characters before `.r2.cloudflarestorage.com` in the token page's S3 endpoint), `R2_ACCESS_KEY_ID=…`, `R2_SECRET_ACCESS_KEY=…`.
   - Check the file without showing values: `ssh <pi> 'sudo ls -l /etc/moneyverse-backup && sudo awk '"'"'{n=substr($0,1,index($0,"=")-1); v=substr($0,index($0,"=")+1); printf "%-24s length %3d%s\n", n, length(v), (n ~ /_URL$/ ? ", starts " substr(v,1,8) : "")}'"'"' /etc/moneyverse-backup/env'`. `env` must be `-rw-------  root`; both `…_URL` lines start with `https://`; `R2_ACCOUNT_ID` is 32 long and the Turso token a few hundred.
9. Optional alert: create a free check at healthchecks.io (schedule cron `30 2 * * *`, time zone UTC, grace 1 hour, email to you) and add its ping URL as `HEALTHCHECK_URL=…` to the same file. Without it, a failed or missed run is only in the Pi's journal.
10. Install the timer: `COPYFILE_DISABLE=1 tar --no-xattrs -cf - -C ops/pi moneyverse-backup.service moneyverse-backup.timer | ssh <pi> 'sudo tar -xf - -C /etc/systemd/system --no-same-owner && sudo systemctl daemon-reload && sudo systemctl enable --now moneyverse-backup.timer'`
11. First run now, instead of waiting for 02:30: `ssh <pi> 'sudo systemctl start moneyverse-backup.service; journalctl -u moneyverse-backup -n 20 --no-pager'` must end with `Stored R2 moneyverse-….sql.enc`. Then check that file as below. `ssh <pi> systemctl list-timers moneyverse-backup.timer` shows the next run.

**Checked by the owner:** the first file (2026-12-19) passed `pnpm backup:decrypt` with its restore check, and the first scheduled run (2026-12-20, 02:30 UTC) stored its file.

A run missed while the Pi was off starts when it is back (`Persistent=true`). A failure exits non-zero, shows in `journalctl -u moneyverse-backup` and, with step 9, emails you.

*Check or restore a cloud backup:*

1. `wrangler r2 object list moneyverse-backups --remote` (or the dashboard's R2 bucket view) to pick a file.
2. `wrangler r2 object get moneyverse-backups/<file> --remote --file ~/Documents/moneyverse-backups/<file>`
3. In the repository root: `pnpm backup:decrypt ~/Documents/moneyverse-backups/<file>`. It writes the `.sql` next to it (without sessions) and runs the local restore check.
4. `pnpm db:restore-drill ~/Documents/moneyverse-backups/<file without .enc>` for the full Turso drill, or the restore steps below.

**Check an older file** any time: `pnpm db:restore-check <file.sql>`.

**Restore drill:** `pnpm db:restore-drill <file.sql>` restores a backup into a temporary Turso database (`moneyverse-restore-drill`) the same way as a real restore, compares every table's row count with the file, and destroys the temporary database. Run it after the first backup, after any change to the schema, and every few months.

- **2026-11-28 (owner):** the first backup restored with every row through the shell route below (user 1, passkey 1, exchange rates 12, migrations 3). `turso db create --from-dump` restored the tables but **lost the user and passkey rows**, so it is not used.

**Restore into Turso** (the route the drill uses):

1. `turso db create moneyverse-restore` (an empty database, in the default group near Frankfurt).
2. `turso db shell moneyverse-restore < <file.sql>`: loads the backup.
3. `DATABASE_URL="$(turso db show moneyverse-restore --url)" DATABASE_AUTH_TOKEN="$(turso db tokens create moneyverse-restore --expiration 1d)" pnpm db:migrate:prod`: it should apply nothing new and report all tables present.
4. Create a long-lived token for the app (`turso db tokens create moneyverse-restore`), set `DATABASE_URL` and `DATABASE_AUTH_TOKEN` (Production) in Vercel to the restored database, and redeploy.
5. Sign in again with your passkey (sessions are not in backups).

## Incidents

No alerting yet. `Website icon not loaded: <kind>` in the logs is a site that gave no icon, not a fault of the app. Errors are in the Vercel project's logs; a screen that fails shows "Něco se pokazilo" with a code (`Kód chyby`) that matches the log entry's `digest`. First checks: the site redirects to `/sign-in`; `/api/auth/get-session` answers; the Turso database is reachable; `turso db shell moneyverse ".tables"` lists the tables in `src/server/db/target.ts`.

- **2026-11-28, every app screen failed after PR #7:** `no such table: money_account`. The PR #5 and #6 migrations had gone to the local file because `DATABASE_URL` was not set in the terminal. Fixed by migrating Turso; prevented by `pnpm db:migrate:prod`, and a failing quick-add load no longer takes every page down.
