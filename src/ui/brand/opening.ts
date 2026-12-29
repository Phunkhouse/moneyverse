import { createHash } from 'node:crypto'
import { THEME_STORAGE_KEY } from '../theme.ts'
import { LETTERS, SPOT, SPOT_OPACITY } from './mark.ts'

// The screen the service worker shows while the first page is awaited (ADR 0012): the launch image
// once more, with a circle that ripples ("Ripple", owner, 2026-12-28), since iOS shows only a still
// one. scripts/render-icons.ts writes it to public/opening.html, one file that needs no other; after
// a change here run `pnpm icons:render`.

/** --bg of each theme in globals.scss, as in the launch images. */
export const OPENING_BG = { light: '#f6f1ea', dark: '#1c1815' }
/** The mark's width and height in px. */
export const OPENING_MARK = 128

const theme = (name: 'light' | 'dark') =>
  `--bg:${OPENING_BG[name]};--ink:${name === 'light' ? '#2a2420' : '#f6f1ea'};--spot:${SPOT_OPACITY[name]}`

const css = `
:root{color-scheme:light;${theme('light')}}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]){color-scheme:dark;${theme('dark')}}}
:root[data-theme=dark]{color-scheme:dark;${theme('dark')}}
html,body{height:100%;margin:0;background:var(--bg)}
svg{position:fixed;left:50%;top:var(--middle,50%);width:${OPENING_MARK}px;height:${OPENING_MARK}px;margin:-${OPENING_MARK / 2}px;overflow:visible}
circle{fill:${SPOT.fill};opacity:var(--spot);transform-origin:${SPOT.cx}px ${SPOT.cy}px}
.ring{opacity:0}
path{fill:var(--ink)}
@media(prefers-reduced-motion:no-preference){
.ring{animation:ring 2.8s cubic-bezier(.2,.6,.35,1) infinite}
.spot{animation:beat 2.8s ease-in-out infinite}
}
@keyframes ring{0%,6%{transform:scale(1);opacity:0}22%{opacity:calc(var(--spot)*.55)}80%,100%{transform:scale(2.1);opacity:0}}
@keyframes beat{0%,30%,100%{transform:scale(1)}8%{transform:scale(1.07)}}
`

// The theme chosen in Settings, then the middle of the whole screen, where the launch image has the
// mark: below the status bar the page is shorter than the screen. iOS first gives the whole screen's
// height and corrects it a moment later, so it measures again then. Then it asks the service worker, which
// answers once the page has come, and loads the address again to get it. Not sooner: WebKit stops
// drawing a page that is being left (seen on iOS 27). Not at the file's own address, which would only
// bring this screen again.
const js = `
try{const t=localStorage.getItem('${THEME_STORAGE_KEY}');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch{}
const middle=()=>document.documentElement.style.setProperty('--middle',innerHeight-screen.height/2+'px');
if(navigator.standalone){middle();addEventListener('resize',middle)}
if(location.pathname!=='/opening.html')fetch('/opening.html?for='+encodeURIComponent(location.pathname+location.search)).catch(()=>{}).then(()=>location.reload());
`

const hash = (text: string) =>
  `'sha256-${createHash('sha256').update(text).digest('base64')}'`

export const openingPage = () => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${hash(css)}; script-src ${hash(js)}; connect-src 'self'">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="${OPENING_BG.light}">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="${OPENING_BG.dark}">
<meta name="robots" content="noindex">
<title>moneyverse</title>
<style>${css}</style>
<script>${js}</script>
</head>
<body>
<main><svg viewBox="0 0 100 100" role="img" aria-label="moneyverse"><circle class="ring" cx="${SPOT.cx}" cy="${SPOT.cy}" r="${SPOT.r}"/><circle class="spot" cx="${SPOT.cx}" cy="${SPOT.cy}" r="${SPOT.r}"/><path d="${LETTERS}"/></svg></main>
</body>
</html>
`
