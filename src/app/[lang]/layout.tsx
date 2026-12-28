import type { Metadata, Viewport } from 'next'
import { DM_Sans } from 'next/font/google'
import localFont from 'next/font/local'
import { headers } from 'next/headers'

import { themeScript } from '@subfloor/core'
import { NONCE_HEADER } from '@/server/csp.ts'
import { PAGE_LANG, PAGE_VERSIONS } from '@/server/language.ts'
import { LAUNCH_IMAGES } from '@/ui/brand/launch.ts'
import { LanguageProvider } from '@/ui/use-words.client.tsx'
import { getWords } from '@/ui/use-words.server.ts'
import { THEME_STORAGE_KEY } from '@/ui/theme.ts'
import { TrackInput } from '@/ui/TrackInput.tsx'
import '@/app/globals.scss'
// After globals.scss, which names the layer order (ADR 0007).
import '@subfloor/core/base.css'

// Self-hosted at build time by next/font; latin-ext carries the Czech letters. One variable file
// holds every weight, and the optical size axis draws the large figures as the design does.
const dmSans = DM_Sans({
  subsets: ['latin', 'latin-ext'],
  axes: ['opsz'],
  variable: '--font-dm-sans',
  display: 'swap',
})

// Geist 500 trimmed by Google Fonts to "0123456789,.+-−", for large figures (MON-89); its licence is
// beside it. No stand-in font of its own, which would also draw the letters meant for DM Sans.
const geistDigits = localFont({
  src: '../../ui/fonts/geist-digits.woff2',
  weight: '500',
  variable: '--font-geist-digits',
  display: 'swap',
  adjustFontFallback: false,
})

/**
 * Every page is made for its request: one prepared at build time could not carry the request's nonce,
 * and its scripts would not run (ADR 0022). Next asks for this line where a layout waits for a request.
 */
export const instant = false

export const generateStaticParams = () =>
  PAGE_VERSIONS.map((lang) => ({ lang }))

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  const { name, description } = t.app
  return {
    title: { default: name, template: `%s · ${name}` },
    description,
    applicationName: name,
    appleWebApp: {
      capable: true,
      title: name,
      statusBarStyle: 'default',
      startupImage: LAUNCH_IMAGES,
    },
    // `capable` above writes only the tag without "apple-", and iOS then leaves the images out.
    other: { 'apple-mobile-web-app-capable': 'yes' },
    formatDetection: { telephone: false },
  }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // --bg of each theme in globals.scss: metadata cannot read a CSS variable, so change both.
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f1ea' },
    { media: '(prefers-color-scheme: dark)', color: '#1c1815' },
  ],
}

/**
 * The version (language, number format and whether numbers show) is part of the route but never of the address:
 * src/proxy.ts picks it (ADR 0016).
 */
export default async function RootLayout({ children }: LayoutProps<'/[lang]'>) {
  const { language, page } = await getWords()
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined
  return (
    <html
      lang={PAGE_LANG[language]}
      className={`${dmSans.variable} ${geistDigits.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Subfloor's: applies the saved theme before the first paint (ADR 0007). */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: themeScript(THEME_STORAGE_KEY) }}
        />
      </head>
      <body>
        <TrackInput />
        <LanguageProvider page={page}>{children}</LanguageProvider>
      </body>
    </html>
  )
}
