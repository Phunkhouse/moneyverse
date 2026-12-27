# 0013. Account pictures from an upload or a website

Date: 2026-12-22  
Status: accepted

## Context

R-29 lets an account show a picture, such as a bank's logo, instead of a drawn icon (MON-57, [board 12](../design/mockups/12-account-icon.html)). The owner decided on 2026-12-22:

- both ways are built: an uploaded picture, and a website's icon fetched once and kept as a copy,
- our server fetches the icon from the site itself, not through an icon service,
- a picture replaces only the drawn icon; the account's colour is still chosen, for its chart and rows.

Two things are new for this app: it accepts files that are not its own export, and its server opens an address a user typed. The second could be misused to reach addresses only the server can (SSRF).

Tried on 2026-12-22 with Node 26.13 and `sharp` 0.35.5, which Next already brings:

- `sharp` works here without its install script, drops a photo's hidden details (EXIF) when it writes a new file, and can refuse a picture with too many pixels. It reads SVG, and does not read ICO.
- Node asks a custom `lookup` before connecting to a name, so an address can be refused at that moment. It does **not** ask for a host that is already an IP address, so those must be refused separately.

## Decision

### One kind of picture

- Whatever comes in, the server decodes it and writes a **new** 128 × 128 px WebP on a white background, at most 32 kB. The original is never kept, nor its name or hidden details.
- The server accepts PNG, JPEG and WebP, recognised by content and not by name, up to 1 MB and 25 million pixels. Not SVG, which can carry scripts and references.
- `sharp` becomes a direct dependency. Its install script stays denied.

### Upload

- The browser shrinks the chosen picture before sending it, so a large photo works and its location never leaves the phone. The server does not rely on that and applies every check above.

### Website

- The user types an address; the server looks in the page for the site's icon, prefers the largest, and falls back to `/apple-touch-icon.png` and `/favicon.ico`. From an ICO file it takes the largest picture inside, a PNG or, in older files, an uncompressed bitmap, which our own code reads (`src/server/web/ico.ts`; added 2026-12-23, because some banks have nothing else). SVG icons are skipped.
- The result comes back as a preview and is saved with the form, through the same checks as an upload. The site is never asked again.
- **Limits on every request, redirects included:**
  - `https` on port 443 only, no user name or password in the address, and no IP address in place of a name,
  - the name is resolved once, refused if **any** of its addresses is not public (private, loopback, link-local, carrier, multicast and reserved ranges, IPv4 and IPv6), and the connection goes to the address that was checked,
  - at most 3 redirects, 5 seconds a request and 10 seconds in all, 512 kB read of a page and 1 MB of a picture, counted unpacked when a site sends gzip,
  - no cookies, no referrer and a general `User-Agent`; nothing about the account or the user.
- At most 20 tries an hour per user, counted in the database.
- The user sees one message for every failure, "Ikonu se nepodařilo načíst. Nahrajte obrázek.", so it tells nothing about what the server can reach. Logs hold the kind of failure, not the address.

### Storage

- A table `account_picture`: the account (deleted with it), the WebP, a hash of it, and the website's name when it came from one. Lists of accounts read only the hash. A migration, applied before the deployment.
- In the database and not in file storage: ten accounts take at most about 320 kB, and backups and restores include them without another service.
- Served from an address of the app to its signed-in owner only; anyone else gets "not found". Browsers must ask again before showing a stored copy.
- **Export and import:** the picture is in the export as text (base64), with the website's name. The file version stays 1. An imported picture goes through the same checks as an upload.

### On the screen

- As on the board: icon set, website or upload, then the colour. The picture is a round badge over the account's coloured spot, in light and dark, everywhere the account's icon shows (owner, 2026-12-23, MON-85; a white tile before). Stored pictures are already on white, so a logo with a ground of its own fills the badge and any other stands on white. Pictures of the user's other accounts are offered for reuse, as copies.
- A drawn icon can be chosen again at any time, which deletes the picture. Pictures need a connection.

### Order of work

1. **Upload:** the table, checks, serving, export and import, and the picker.
2. **Website:** the fetch with its limits, and the picker's third choice.

One pull request each; the migration comes with the first. Each is tested against unsafe input: files that lie about their type, are too large or damaged, and addresses that are private, redirect to a private one, or resolve to one. Tests use a local server, never a real site.

## Alternatives considered

- **Upload only:** no outside requests, about half the work. The owner chose both.
- **An icon service (Google, DuckDuckGo):** finds more icons and is one known address, but learns which banks and brokers are looked up.
- **The browser fetches the icon:** other sites do not allow a page to read their pictures, and the site would see the user's own address.
- **File storage (Vercel Blob):** another service, another secret, and pictures outside the backup.
- **Only checking the address before the request:** the name can resolve to another address a moment later, so the check belongs to the connection.

## Consequences

- Some sites block requests from servers, or have only an SVG icon or one smaller than 32 px. Then the user uploads a picture.
- The app decodes files from outside, so security updates of `sharp` matter more; Dependabot reports them.
- The site sees one visit from the hosting provider, with no link to the user.
- A browser may keep copies of shown pictures after signing out, until its cache is cleared.
- Exports grow by up to about 45 kB an account, far below the import limit (4.4 MB since MON-135).
- Revisit if pictures are wanted elsewhere, such as for categories, or when shared ledgers arrive (R-20).
