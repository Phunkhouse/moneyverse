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
  - Components Subfloor lacks stay ours: Card, Row, Money, Keypad, Chip, Pill, Glyph, IconButton and the charts.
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
