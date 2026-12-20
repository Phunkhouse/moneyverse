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
- **Sheet on Subfloor** (MON-40, PR #22, owner checked on a phone): a bottom sheet below 760 px, a centred dialog from it; swipe down to close on touch screens. Subfloor's colours come from ours in `globals.scss`. Focus rings hide after a tap or click and show after a key; text fields and selects keep theirs. Playwright's `iphone` project (WebKit) runs the sheet flows with its own invented user.
- **Select on Subfloor** (MON-41, PR #23, owner checked on a phone): kept in the TextField's look until MON-43; its open list is Subfloor's where the browser can style it (current Chrome and Safari, on an iPhone too), with Moneyverse's accent. `e2e/accounts.spec.ts` checks the account type.
- In review (MON-42, branch `feat/subfloor-segmented`): the kit's `Segmented` wraps Subfloor's (insights, quick add, the category sheet, the theme switch); screens unchanged. Its choices are 44 px tall (Subfloor's least touch target) instead of about 31 px, and the chosen one's gradient is 15% deeper so white text keeps 4.5:1 (it was 3.5:1 at the pink end).

## Next step

**Owner:**

1. Review MON-42's PR and confirm the listed changes of look on a phone.
2. MON-37: the Healthchecks.io alert (runbook "Cloud backups" step 9).
3. MON-18: the redesign decisions.
4. MON-6 and MON-7: the walkthrough, then H-1 and H-4.

**Then:** the remaining Subfloor moves, one PR each, MON-43 to MON-49, in the order the owner sets.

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
  - `pnpm e2e` passed: 49 tests, 40 on `phone` (Chromium, axe on every screen) and 9 on `iphone` (WebKit).
  - A temporary Playwright script (not committed) measured every segmented control (home, charts, quick add, the category sheet) at 375 and 1280 px, light and dark, on production builds before and after, and took screenshots. Contrast computed from the tokens: white on the deepened gradient at least 4.69:1; the other choices' text 6.7:1 (light) and 8.1:1 (dark).
- **Revision:** branch `feat/subfloor-segmented` from `main` at `911fdab`, changes uncommitted at the time.
- **Working tree:** this branch's changes only.
- **Not run:** a real phone, and Firefox.
