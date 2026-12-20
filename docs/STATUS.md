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
- **Segmented on Subfloor** (MON-42, PR #24, owner checked on a phone): choices 44 px tall; the chosen one's gradient 15% deeper for 4.5:1.
- **TextField on Subfloor** (MON-43, PR #25, owner checked on a phone): a new kit `DateField` (Czech words in `messages.ts`) takes the account form's day; the field look lives once in `src/ui/kit/_field.scss` for TextField, DateField and Select; field text is 16 px. Amounts as `NumberField` is MON-50; quick add's date picker goes with its chips (MON-48).
- **Toast on Subfloor** (MON-44, PR #26, owner checked on a phone): Subfloor's `Snackbar`, styled in `globals.scss`; Undo says "Vráceno zpět" in the same snackbar.
- **Button on Subfloor** (MON-45, PR #27, owner checked on a phone): `Button`, `IconButton` and a new kit `ButtonLink` wrap Subfloor's; primary buttons are solid brand violet (owner, 2026-12-20); every button is 44 px tall. The theme toggle keeps its old look until MON-49; the final audit is MON-51.
- **Banner and EmptyState on Subfloor** (MON-46, PR #28, owner checked on a phone): tones use Subfloor's words; a new kit `Note` takes the "nothing yet" lines and the charts' footnotes.
- **Tag on Subfloor** (MON-47, PR #29, owner checked on a phone): the kit's `Pill` is now `Tag`, wrapping Subfloor's, with the same colour pairs.
- In review (MON-47 follow-up, branch `fix/net-worth-tag`): the overview's net worth change badge is a kit `Tag` (tone `hero`) with a dark tint, so its white words reach 5.4:1 on the light theme's gradient (3.4:1 before).

## Next step

**Owner:**

1. Review the MON-47 follow-up PR and confirm the badge on a phone.
2. MON-37: the Healthchecks.io alert (runbook "Cloud backups" step 9).
3. MON-18: the redesign decisions.
4. MON-6 and MON-7: the walkthrough, then H-1 and H-4.

**Then:** the remaining Subfloor moves, one PR each, MON-48 to MON-51, in the order the owner sets.

## Blockers and open questions

- **Owner, still unconfirmed:**
  - `turso db shell moneyverse "PRAGMA foreign_keys"` prints `1`.
  - The `e2e` check is required in branch protection (optional).
- **On 2026-12-27:** check H-3's idle rule and read Vercel Hobby's limits.
- **Waiting for the owner or H-4:** O-14.
- **Open questions:** Q-1 and Q-3 to Q-10 ([SPEC](SPEC.md#planning-and-open-questions)).

## Last verified

- **Commands:**
  - `pnpm verify` passed: format:check, lint, typecheck, 179 tests and the build.
  - `pnpm e2e` passed: 51 tests, 41 on `phone` (Chromium, axe on every screen) and 10 on `iphone` (WebKit).
  - A temporary Playwright script (not committed) measured the badge at 375 px light and dark and 1280 px light, on production builds of `main` and of this branch; contrast computed across the hero gradient.
- **Revision:** branch `fix/net-worth-tag` from `main` at `dfe74f1`, changes uncommitted at the time.
- **Working tree:** this branch's changes only.
- **Not run:** a real phone, and Firefox.
