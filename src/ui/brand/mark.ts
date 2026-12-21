// The "mv" mark (docs/design/mockups/logo.html): the letters over a terra spot, in a 100 × 100 box.
// The letters are DM Sans 500 as outlines, so the icons need no font. Used by Brand.tsx and by
// scripts/render-icons.ts; after a change run `pnpm icons:render`.

export const SPOT = { cx: 38, cy: 44, r: 22, fill: '#b8694c' }

/** The spot is stronger on dark; the app takes it from --spot-opacity in globals.scss. */
export const SPOT_OPACITY = { light: 0.5, dark: 0.75 }

export const LETTERS =
  'M21.21 68L21.21 43.2L25.6 43.2L26.06 47.32L26.26 47.32C27.07 45.75 28.16 44.57 29.54 43.78C30.91 42.99 32.45 42.6 34.13 42.6C35.42 42.6 36.58 42.78 37.63 43.15C38.67 43.52 39.59 44.07 40.37 44.79C41.14 45.52 41.78 46.46 42.26 47.6L42.46 47.6C43.37 45.97 44.52 44.73 45.92 43.88C47.31 43.03 49.04 42.6 51.11 42.6C52.97 42.6 54.59 43.01 55.99 43.82C57.39 44.64 58.48 45.86 59.27 47.51C60.06 49.15 60.45 51.21 60.45 53.68L60.45 68L55.5 68L55.5 54.19C55.5 51.78 55.02 49.96 54.06 48.72C53.1 47.47 51.63 46.85 49.64 46.85C48.41 46.85 47.32 47.11 46.37 47.63C45.43 48.15 44.69 48.95 44.15 50.04C43.6 51.13 43.33 52.51 43.33 54.19L43.33 68L38.34 68L38.34 54.19C38.34 51.78 37.86 49.96 36.9 48.72C35.94 47.47 34.53 46.85 32.66 46.85C31.54 46.85 30.5 47.18 29.52 47.83C28.54 48.49 27.74 49.43 27.13 50.65C26.52 51.88 26.21 53.38 26.21 55.17L26.21 68L21.21 68ZM68.06 68L59.45 43.2L64.69 43.2L71.41 64.3L71.63 64.3L78.38 43.2L83.53 43.2L74.92 68L68.06 68Z'

/** The mark as an SVG fragment, for files that cannot use the component. */
export function markSvg(theme: 'light' | 'dark') {
  const ink = theme === 'light' ? '#2a2420' : '#f6f1ea'
  return (
    `<circle cx="${SPOT.cx}" cy="${SPOT.cy}" r="${SPOT.r}" fill="${SPOT.fill}" opacity="${SPOT_OPACITY[theme]}"/>` +
    `<path d="${LETTERS}" fill="${ink}"/>`
  )
}
