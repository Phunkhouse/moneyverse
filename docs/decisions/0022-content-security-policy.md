# 0022. A Content-Security-Policy with a nonce for every page

Date: 2026-12-26  
Status: accepted

## Context

The app shows a person's finances behind a login. Its Content-Security-Policy only forbade framing, plugins and foreign form or base addresses, so a script that got into a page, for example through a dependency's bug, could have run and read everything (MON-11, from the review of PR #1).

A strict policy lets a page run only scripts it recognises. Next puts inline scripts into every page, so each needs a nonce, a random value made for one request. A page prepared at build time has no request and cannot carry one.

## Decision

- `src/proxy.ts` makes a nonce for every page and sends the policy (`src/server/csp.ts`). Scripts run only with the nonce, or when such a script loads them (`'strict-dynamic'`). Everything else comes from the app itself, plus `blob:` and `data:` for pictures.
- **Every page is made for its request.** The root layout reads the nonce, which ends the preparing of whole pages at build time that [ADR 0016](0016-languages.md) counted on. The parts below the layout are still prepared, so a tap between pages shows the next one at once.
- `style="…"` attributes stay allowed (`style-src-attr 'unsafe-inline'`): sizes and colours come from the data. They cannot run a script. Inline style sheets need the nonce.
- API routes and files get the short policy without scripts. Each answer has exactly one policy: `next.config.ts` sets it only where the proxy does not run.
- Development also allows `eval` and inline styles, which React and Next need there.

## What it costs

Measured on 2026-12-26 with a production build on the owner's Mac, before and after:

| | Prepared pages | With nonces |
| --- | --- | --- |
| First byte of Overview | 3 to 8 ms | 3 to 10 ms |
| A tap until the next page's menu item is chosen, with every answer delayed by 600 ms | 63 to 131 ms | 63 to 128 ms |

Not measured on Vercel. There a prepared page came from its cache after the proxy had run; now the page's function runs as well. In a short try from the owner's network, a warm function answered about as fast as a prepared page.

## Alternatives considered

- `'unsafe-inline'` for scripts: pages stay prepared, but an injected inline script would run, which is what the policy is for.
- Hashes of the inline scripts in prepared pages: 92 different ones in one build, known only after the proxy is built. A single missing one would leave a page dead.
- Next's `experimental.sri`: covers script files, not the inline scripts, and is experimental.

## Consequences

- A new inline script needs the nonce (`headers()`, `x-nonce`). A new outside address for scripts, pictures or requests needs a change in `src/server/csp.ts`; `e2e/csp.spec.ts` opens every screen and fails on anything refused.
- Scripts that Vercel adds itself, such as the toolbar on previews, are refused.
- If the root layout itself fails, Next may show an error page prepared at build time, whose scripts would not run: the text shows, its button does nothing. Not tried.
- To go back, return `BASE_CSP` for pages in `src/proxy.ts` and take `headers()` and `instant` out of the root layout.
