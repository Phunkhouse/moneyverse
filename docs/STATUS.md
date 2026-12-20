# Status

Rewritten, not appended, at every handoff and whenever the state changes materially. Under one page; history lives in Git.

Updated: 2026-12-20 by Claude Code

## Goal

The MVP in [SPEC.md](SPEC.md) (D-3) is built. Next work comes from the Vikunja queue (project Moneyverse, `MON`), the only backlog, in the order the owner sets. The kit moves onto Subfloor first ([ADR 0007](decisions/0007-subfloor-ui-foundation.md), MON-40 to MON-49), then the redesign, which starts with MON-18 (owner decisions).

## State

- **The MVP build order is complete:** PRs #1 to #13 are merged, the last being backups.
- Deployed at https://money.david-krapka.eu. The owner has started entering real data (accounts, no transactions yet), so the risk trigger "has real users" applies.
- **Restore drill, 2026-11-28 (owner):** a `pnpm db:backup` file restored into Turso with every row through `turso db shell` (PR #14).
- **Daily cloud backups run on their own** ([ADR 0006](decisions/0006-cloud-backups.md), PRs #15 to #17): the owner's Raspberry Pi runs a systemd timer at 02:30 UTC, fetches Turso's dump with a read-only token, encrypts it with the owner's public key and uploads it to R2 (`moneyverse-backups`, deleted after 30 days). The first file (2026-12-19) passed `pnpm backup:decrypt` and its restore check; the first scheduled run (2026-12-20 03:30 CET) stored its file (owner, MON-38). **"Backups with a tested restore" is met and automatic.** No alert on a failed night yet (MON-37).
- **Process:** the Vikunja queue is the only backlog, Done policy `verified` (MON-2, PR #18); the owner's Vikunja notifications work (MON-3, PR #19).
- **Subfloor:** accepted (MON-4, PR #20). Base setup merged (MON-39, PR #21): `0.30.1` installed, its `base.css` loaded, the global reset in a layer before Subfloor's, no component replaced.
- In review (MON-40, branch `feat/subfloor-sheet`): the kit's `Sheet` wraps Subfloor's dialog, a bottom sheet below 760 px and a centred dialog from it, with its body rendered only while open; screens unchanged. It closes by swiping down on touch screens (new). Subfloor's colours come from ours in `globals.scss`. Focus rings hide after a tap or click, on our controls too, and show after a key; text fields keep theirs. A new Playwright project, `iphone` (WebKit), runs the quick add and month values flows with its own invented user.

## Next step

**Owner:**

1. Review MON-40's PR and confirm the listed changes of look on a phone.
2. MON-37: the Healthchecks.io alert (runbook "Cloud backups" step 9).
3. MON-18: the redesign decisions.
4. MON-6 and MON-7: the walkthrough, then H-1 and H-4.

**Then:** the remaining Subfloor moves, one PR each, MON-41 to MON-49, in the order the owner sets.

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
  - `pnpm e2e` passed: 47 tests, 39 on `phone` (Chromium, axe on every screen) and 8 on `iphone` (WebKit).
  - A temporary Playwright script (not committed) measured every element of the four sheets (quick add, month values, new category, new account), open, at 375 and 1280 px, on production builds before and after, and took screenshots, also on an emulated iPhone. Another checked focus rings after a click and after a key.
- **Revision:** branch `feat/subfloor-sheet` from `main` at `508a8c2`, changes uncommitted at the time.
- **Working tree:** this branch's changes only.
- **Not run:** a real phone, and Firefox.
