# 0007. Subfloor as the UI kit's foundation

Date: 2026-12-19  
Status: accepted

## Context

[ADR 0002](0002-custom-ui-kit.md) chose a small kit of our own components in `src/ui/kit/` and ruled out headless libraries without a new decision record. Since then, the starter pack's MVP profile offers the `subfloor-ui` recipe for React and Next.js interfaces. [Subfloor](https://github.com/Phunkhouse/subfloor) is the owner's own kit of basic components. They handle keyboard, focus, screen readers, scroll locking and touch, and have almost no look of their own. Moneyverse was set up before the offer existed.

Six of our hand-made components do what Subfloor's do: Button (13 screen files), Sheet (6), Segmented (5), TextField (5), Select (2) and Toast (1). ADR 0002 named sheets, dialogs and listboxes as the parts that are hardest to keep accessible and touch-friendly on our own. Banner and EmptyState have Subfloor counterparts too.

The redesign (Vikunja MON-18 onward) restyles every kit component. Moving to Subfloor afterwards would mean reworking each component twice. The owner decided on 2026-12-19 in chat: **accept the offer, and move before the redesign**.

## Decision

- **Subfloor (`@subfloor/core` and `@subfloor/react`) is the foundation** for the kit's interactive components. Both packages are pinned to the same exact version. At the time of writing that is `0.30.1`; the recipe needs `0.3.1` or later.
- **The kit stays.** Each kit component becomes a wrapper around Subfloor's. Screens keep importing only from `src/ui/kit/`. The wrappers set Moneyverse's look through Subfloor's `--sf-*` tokens, part classes and data attributes, not by overriding its behaviour.
- **The rest of ADR 0002 still holds:**
  - SCSS Modules on our tokens.
  - Native elements first.
  - Our own SVG charts.
  - The development-only `/dev/kit` page.
  - No Tailwind, shadcn/ui, Radix, React Aria, ECharts, Storybook or token tooling.
  - Components Subfloor lacks stay ours: Card, Row, Money, Keypad, Glyph, ActionChip and the charts. (Written as "Card, Row, Money, Keypad, Chip, Pill, Glyph, IconButton and the charts"; Chip, Pill and IconButton turned out to have Subfloor counterparts and moved, see the audit below.)
- **The move follows the recipe's steps "Move an existing project",** one PR at a time:
  1. A base PR: the packages, `base.css`, the reset, the build and test settings, and the AGENTS snippet with a migration line. It replaces no components.
  2. One PR per component type. Each replaces every use of that type and deletes the old component.
  3. A finishing audit of the screens.
  - Every PR that changes how something looks or feels lists each change at the top, for the owner to confirm on a phone.
  - Pieces Subfloor lacks are reported to Subfloor, not built into Moneyverse.
- **Order:** the move comes before the redesign, so the new design is built on Subfloor once.

## Alternatives considered

- **Decline the offer and keep the hand-made kit.** The redesign could start at once, with no package that is still before 1.0. But sheets, selects and toasts would stay ours to keep accessible on phones, and fixes would not be shared with the owner's other projects.
- **Move after the redesign.** The redesign would start sooner, but every overlapping component would be restyled twice.

## Consequences

- **Easier:**
  - Focus, scroll locking, touch and screen-reader behaviour of sheets, selects, segmented controls and toasts come from Subfloor and are fixed there for every project.
  - Tests that only checked that behaviour can be deleted, each one named in its PR with the Subfloor requirement that covers it.
- **Harder:**
  - Subfloor is before 1.0, so a new minor version can break things. Each upgrade bumps all its packages together, reads the changelog and `consumer-rules.md` against the old version, and runs every check.
  - Vitest needs stand-ins for browser APIs jsdom lacks.
  - Browser support narrows to Subfloor's: Safari and iOS 17.4 or later, and the last two versions of Chromium browsers and Firefox. Moneyverse is a personal app used on the owner's phone and computer, so this fits.
  - The redesign starts after about eight small PRs.
- **Revisit** if Subfloor's churn before 1.0 costs more than the components it replaces, or if a Moneyverse screen needs behaviour Subfloor will not offer.

## Finishing audit (MON-51, 2026-12-20)

The move ended with PRs #21 to #33 (MON-39 to MON-50). The screens were then checked against every rule in `consumer-rules.md` for Subfloor `0.30.1`, and the code searched for raw `<button>`, `<input>`, `<select>`, `<dialog>` and `<textarea>`.

### Raw controls that stay

There is no raw `<select>`, `<dialog>` or `<textarea>` left. These raw controls stay, each for the reason given:

- **The navigation's add button**: stayed at this audit because its raised size could not be set through Subfloor's tokens. The redesign's flat round + is the kit's `IconButton` since MON-22.
- **The import form's file picker** (`src/app/(app)/data/ImportForm.tsx`): Subfloor has no file field. It stays a native `<input type="file">` with its own label. If a second project needs one, ask for it in Subfloor.
- **Hidden fields** in the category and account forms: form data, not controls.
- **In the kit:**
  - `Keypad`'s keys: Subfloor has no keypad.
  - `Row` when it is a button: the whole row is the button, with no button drawn inside it, so it is not a `ButtonLook`.
  - `ActionChip`: the rules leave chips that are plain buttons to the project.
- **The bottom bar and sidebar links** (`Nav.tsx`): the app's own navigation landmark, with `aria-current="page"`. They are neither link tabs within a page (`SegmentedLinks`) nor a phone menu (`MobileNav`). They stay ours, and the redesign revisits them.

### Rule breaks left

These break a rule. They are follow-up tasks in Backlog, captured on the owner's word (2026-12-20):

1. **Hints, a warning and "nothing yet" lines drawn as our own paragraphs** instead of `Note` (MON-52):
   - quick add's "same account" warning (`.warn`);
   - the account form's two hints;
   - the category form's "kind is fixed" line;
   - the account page's archived line and "no transactions yet";
   - the category lists' "no categories yet".
2. **The archived accounts and archived categories** fold in a bare, styled `<details>` instead of `Disclosure` (MON-53).
3. **Loading fallbacks** are the words "Načítání…" instead of a `Skeleton` laid out like the content: Účty, an account's page, Kategorie and Transakce (MON-54), and Přehled ×2, which MON-24 (the Přehled redesign) covers. Grafy has one too; the audit missed it, and it was found during MON-54 (2026-12-21).

### Checked and following the rules

- Buttons, icon buttons and button links.
- Fields, dates and amounts.
- Choices: chips and segmented controls.
- The sheet and the snackbar.
- Banners, empty states, tags and the theme menu.
- Focus rings follow `data-sf-input` (`globals.scss`).
- No global element rules, no sideways scrolling rows, no scroll lock or focus trap of our own.

Muted paragraphs that introduce a card or a sheet are body text, not hints, and stay. The small uppercase labels above sections are ours by the rules.

## Added since: room for the keyboard (2026-12-23, MON-75)

Subfloor's dialog (up to `0.33.2`) keeps the page behind it still, so on a phone the keyboard covers a low field with no way to scroll to it. `src/ui/kit/KeyboardRoom.tsx` and the `--keyboard` rules in `Sheet.module.scss` work around it for every sheet. The behaviour belongs in Subfloor's dialog, on by default (owner, 2026-12-23; Vikunja SUB-130); once it is there, both go away and `e2e/keyboard.spec.ts` stays.

**Done with the upgrade to `0.34.0`** (2026-12-23, MON-90): our code is gone, and Subfloor's dialog makes the room. The other new rules since `0.30.1` were checked against the screens. The last one, text lines a whole number of pixels high, is met since MON-91 (2026-12-23): every element rounds its line height for its own text size (`src/ui/styles/_lines.scss`), so styles set `--line-height`, never `line-height`, and `e2e/whole-pixels.spec.ts` checks the screens and sheets. The rounded height is a length since 2026-12-26, not the number Subfloor asks for: CSS makes that number from an angle, which came out up to 1/64 px short in Chromium and still put words a pixel above their icon. Subfloor `1.0.1` has the same shortfall in its own `--sf-line-height-whole`, note and field hint, which `globals.scss` and the kit correct.

**Upgraded to `1.0.0`** (2026-12-23): nothing public was removed or renamed since `0.34.0`. Its dialog starts at the top each time it opens, so `ChangeOrder` no longer makes a new one to get that; `e2e/account-order.spec.ts` checks it.

**Upgraded to `1.0.1`** (2026-12-26): its number field takes off the `pattern` that made Safari offer saved verification codes, so the kit no longer does (MON-109); `e2e/amounts.spec.ts` checks it. That is the only change.
