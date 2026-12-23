import type { MetadataRoute } from 'next'
import { DEFAULT_LANGUAGE, PAGE_LANG } from '@/server/language.ts'
import { messages } from '@/ui/messages/index.ts'

// The service worker is public/sw.js (ADR 0012). Icons: public/icons/,
// rendered by `pnpm icons:render`;
// the favicon and Apple icon are file icons in src/app.
// One for everyone: an installed app keeps its manifest, whatever language is chosen later.
export default function manifest(): MetadataRoute.Manifest {
  const t = messages[DEFAULT_LANGUAGE]
  return {
    id: '/',
    name: t.app.name,
    short_name: t.app.name,
    description: t.app.description,
    lang: PAGE_LANG[DEFAULT_LANGUAGE],
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    // --bg of the light theme in globals.scss: a manifest cannot follow the system theme.
    background_color: '#f6f1ea',
    theme_color: '#f6f1ea',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
