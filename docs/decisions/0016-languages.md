# 0016. English and Czech

Date: 2026-12-23  
Status: accepted; the thousands mark in English changed on 2026-12-25 (MON-111) and became a choice the same day (MON-112)

## Context

The app is Czech only (R-25). On 2026-12-22 the owner asked for English as the main language, with Czech as a choice in Settings (MON-61 to MON-63). The owner decided on 2026-12-23:

- everyone gets English on the day it becomes the default, people who already use the app included,
- amounts look like the mockups: `58 420 Kč`, `€1 236.00`, `$28 450.00`, with British dates such as `26 November 2026` (until 2026-12-25 with a comma between thousands, `58,420 Kč`; the owner then chose a space, as in Czech),
- where nobody has chosen a language, the sign-in and invite pages follow the device,
- page addresses change to English.

About 70 files read one Czech list of texts, and formats and sorting are fixed to Czech. Pages are partly prepared at build time, before anyone's language is known.

## Decision

**Whose language**

- **Setting:** `language` in `user_setting` (migration `0012_language`), `en` or `cs`, empty until the user chooses. The ledger checks the values, as for the display currency (ADR 0011). Empty means the app's default: Czech until MON-63, English from then on. So that change touches nobody's data and leaves everyone's own choice alone.
- **Export** carries the setting without a new file version; importing a file without it leaves the user's own.
- **On the device:** a cookie `mv-lang` holds the version (`en`, `en-comma` or `cs`: the language with its number format), so signed-out and offline pages know it. It holds nothing else and stays after signing out. The account's setting wins: when a signed-in page finds the cookie differs, it corrects it and loads again.
- **Without a cookie:** a device set to Czech or Slovak gets Czech, any other English. Until MON-63 it gets Czech, as today.
- **A new account**, from MON-63 on, starts in the language its invite page was shown in, saved as its choice, so nobody's language changes right after they accept. Not before: until then every invite page is Czech, and saving that would keep those people in Czech when English becomes the default.

**How a page gets it**

- Pages move under `src/app/[lang]/`, and `src/proxy.ts` picks the version and serves the matching version. **The address does not show the language**, and pages for each are still prepared at build time (until [ADR 0022](0022-content-security-policy.md): now only their parts are). API routes stay where they are.
- Tried on Next.js 16.4.6 in a throwaway app: both languages at one address, moving between pages, and saving. After switching, the open page keeps its old language, so the app loads it again.
- Server components read the language from `next/root-params`, client components from a context. Server actions can use neither, so they read the cookie by the same rule as the proxy.
- The offline page is stored in the device's language, and again after a switch (extends ADR 0012). The new one is used once the app has been closed (MON-77).

**Texts and formats**

- One list per language in `src/ui/messages/`, both of one type, so a missing text fails the type check. Each has its own plural rules. Still no translation library. Browsers get both lists, about 10 kB more compressed, because the texts include functions, which a server cannot send.
- `src/ui/format.ts` takes the language. Names sort by its alphabet. Weeks start on Monday and days follow Czech time in both.
- **Thousands** are separated by a non-breaking space in both languages; the decimal mark and the currency's place stay the language's own (`1 234.50 Kč`, `1 234,50 Kč`). No English locale writes numbers so in every browser, so the formatter replaces the comma itself. Subfloor's field leaves thousands unmarked in English, so `AmountField` adds the spaces when the field is not being typed in.
- **A comma instead, in English** (MON-112): a choice under Settings → Language, `121 060` or `121,060`, kept as `number_format` in `user_setting` (migration `0021_number_format`), empty until chosen, which means the space. The export carries it like the language. Czech does not offer it, because its comma starts the decimals; the choice is kept for a return to English.
- English with commas is a third prepared version of every page (`en-comma`), beside `en` and `cs`, so the proxy, server actions and the offline page follow the choice by the language's own rule.
- In amount fields the comma is only drawn over the field: Subfloor and the browser's check would read a `1,234` inside it as 1.234, so the field itself keeps `1234`. With forced colours the plain number shows.
- **Typed amounts:** spaces separate thousands and a comma or a dot starts the decimals, as today. In English, a comma followed by exactly three digits separates thousands: `1,234` is 1234 and `1,50` is still 1.50. In Czech `1,234` stays an error, as it is more likely a slip. Subfloor's field reads `1,234` as 1.234 in every language, so the kit's `AmountField` must handle it first, and the server is told the language and applies the same rule.
- What people typed (accounts, categories, notes) is never translated. The rule for two categories with the same name does not depend on the language.

**Page addresses** are English in both languages since MON-66: `/accounts`, `/transactions`, `/categories`, `/charts`, `/settings`, `/sign-in`, `/invite` and `/plan?view=calendar`; `/plan`, `/data` and `/offline` stayed. The Czech ones redirect permanently (`next.config.ts`), so saved links, open invites and the installed app keep working. Browsers remember a permanent redirect, so an old address must not get a new page.

## Alternatives considered

- The language in the address (`/en/ucty`): the framework's usual way, but it makes every link longer, and a shared or saved link would override the reader's own choice.
- Reading the setting while each page renders: no move of files, but no page could be prepared at build time, so every one would open slower.
- A library such as `next-intl`: useful with many languages or outside translators. For two, a typed list does the same with nothing to install.
- `CZK 1,234.50`, the standard British form: the owner chose the mockups' form.
- A comma between thousands in English, the usual form and the app's until 2026-12-25: the owner reads a space more easily. Since MON-112 it is a choice.
- The number format read separately from the language, in a cookie of its own: every place that knows the language would have to learn a second value, and prepared pages would still need a version each.
- Addresses in the user's language: every page would have two, and a shared link would not match the reader's.

## Consequences

- MON-61 moves almost every page's file, so its pull request is large although nothing changes on screen.
- The build prepares every page three times.
- Every new text is written twice, and the browser tests that read texts need both languages where wording matters.
- `Kč` in an English sentence is not standard, so the formatter puts it together itself.
- Checked on the deployed app on 2026-12-23: Vercel's cache serves each language its own page.
- English pages say `en-GB`, not `en`: Subfloor's date field takes its format and first weekday from the page, and a plain `en` means American dates.
- A device that keeps no cookies cannot remember a language, so a page switches by itself at most once per tab.
- Replaces "Czech only" in R-25, AC-16 and C-01, first in the discovery brief, then in the SPEC, the assumptions and AGENTS.md.
- Revisit with a third language, or when the lists slow the first load.
