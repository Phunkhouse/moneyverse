// The Content-Security-Policy (ADR 0022). A page may run only scripts that carry the nonce made for
// its request, and those they load, so a script slipped into a page does nothing.

/** For everything: no framing, no plugins, no form or base address that leads elsewhere. */
export const BASE_CSP =
  "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"

/** How the root layout learns the nonce; Next reads it from the policy itself. */
export const NONCE_HEADER = 'x-nonce'

export const newNonce = () => btoa(crypto.randomUUID())

/** The policy of a page. In development React needs eval, and styles come as inline ones. */
export function pageCsp(nonce: string, development = false) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${development ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    // React writes style="…" for sizes and colours that come from the data. It cannot run anything.
    "style-src-attr 'unsafe-inline'",
    // A chosen picture is a blob: until it is saved; a website's icon arrives as data:.
    "img-src 'self' blob: data:",
    BASE_CSP,
  ].join('; ')
}
